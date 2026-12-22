//! Server-confirmed password preflight for joining password-protected servers.
//!
//! The launcher sends a side-effect-free `AUTH_CHECK` (SHA-256 hex hash of the
//! password) and waits for the server's explicit `AUTH_REPLY` before launching
//! the game. A wrong, missing, malformed, dropped or silent response is a hard
//! failure; the overall wait is strictly bounded at 60 seconds and can be
//! cancelled by the user. Plaintext passwords are never logged.

use std::sync::{Arc, Mutex};
use std::time::Duration;

use sha2::{Digest, Sha256};
use tokio::net::{lookup_host, UdpSocket};
use tokio::time::{timeout, timeout_at, Instant};

const MAGIC: [u8; 2] = *b"VM";
const REFUSE: u8 = 11;
const AUTH_CHECK: u8 = 26;
const AUTH_REPLY: u8 = 27;
pub const AUTH_TIMEOUT: Duration = Duration::from_secs(60);

pub const HELLO_PORT: u16 = 15911;
const HELLO_TIMEOUT: Duration = Duration::from_secs(10);

/// Simple plaintext "Hello" handshake that replaces the timed-out password
/// preflight. The launcher sends `Hello` and the server replies `Hello`.
const HELLO_MSG: &[u8] = b"Hello";

/// Shared join/auth in-flight state stored on `LauncherState`.
#[derive(Default)]
pub struct JoinControl {
    active: Option<u64>,
    next_id: u64,
    cancelled_id: Option<u64>,
}

pub type JoinControlHandle = Arc<Mutex<JoinControl>>;

pub fn new_join_control() -> JoinControlHandle {
    Arc::new(Mutex::new(JoinControl::default()))
}

/// Owns one in-flight join attempt; clearing on drop resets state on failure,
/// timeout, cancellation or success.
pub struct JoinGuard {
    control: JoinControlHandle,
    id: u64,
}

impl Drop for JoinGuard {
    fn drop(&mut self) {
        if let Ok(mut c) = self.control.lock() {
            if c.active == Some(self.id) {
                c.active = None;
                if c.cancelled_id == Some(self.id) {
                    c.cancelled_id = None;
                }
            }
        }
    }
}

/// Start one join attempt, rejecting an overlapping/repeated request.
pub fn begin_join(control: &JoinControlHandle) -> Result<JoinGuard, String> {
    let mut c = control.lock().map_err(|_| "Join state is unavailable".to_string())?;
    if c.active.is_some() {
        return Err("A join request is already in progress. Wait for it to finish or cancel it.".to_string());
    }
    c.next_id = c.next_id.wrapping_add(1).max(1);
    let id = c.next_id;
    c.active = Some(id);
    c.cancelled_id = None;
    Ok(JoinGuard { control: control.clone(), id })
}

pub fn cancel_join(control: &JoinControlHandle) -> Result<bool, String> {
    let mut c = control.lock().map_err(|_| "Join state is unavailable".to_string())?;
    match c.active {
        Some(id) => {
            c.cancelled_id = Some(id);
            Ok(true)
        }
        None => Ok(false),
    }
}

fn is_cancelled(guard: &JoinGuard) -> bool {
    guard
        .control
        .lock()
        .map(|c| c.cancelled_id == Some(guard.id))
        .unwrap_or(false)
}

fn password_hash_hex(password: &str) -> String {
    let digest = Sha256::digest(password.as_bytes());
    digest.iter().map(|b| format!("{b:02x}")).collect()
}

fn auth_check_packet(password: &str) -> Vec<u8> {
    let hash = password_hash_hex(password);
    // Wire format matches the server's Msg::decode for AUTH_CHECK:
    //   [V][M][AUTH_CHECK][len u8][raw hex hash bytes...]
    // The server's R::bytes() reads a length byte then N bytes, so we must
    // include the length prefix (64 for a SHA-256 hex digest).
    let mut packet = Vec::with_capacity(3 + 1 + hash.len());
    packet.extend_from_slice(&MAGIC);
    packet.push(AUTH_CHECK);
    packet.push(hash.len() as u8);
    packet.extend_from_slice(hash.as_bytes());
    packet
}

fn parse_reason(b: &[u8], at: usize) -> Option<String> {
    let len = *b.get(at)? as usize;
    let bytes = b.get(at + 1..at + 1 + len)?;
    String::from_utf8(bytes.to_vec()).ok()
}

/// Wait for the server's explicit confirmation of the password hash.
pub async fn confirm_password(
    host: &str,
    port: u16,
    password: &str,
    guard: &JoinGuard,
) -> Result<(), String> {
    let deadline = Instant::now() + AUTH_TIMEOUT;
    let result = timeout_at(
        deadline,
        confirm_inner(host, port, password, guard, deadline),
    )
    .await;
    match result {
        Ok(inner) => inner,
        Err(_) => Err("The server did not confirm the password within 60 seconds (timed out).".to_string()),
    }
}

async fn confirm_inner(
    host: &str,
    port: u16,
    password: &str,
    guard: &JoinGuard,
    deadline: Instant,
) -> Result<(), String> {
    if is_cancelled(guard) {
        return Err("Join cancelled.".to_string());
    }
    let host_clean = host.trim().trim_start_matches('[').trim_end_matches(']');
    let mut addrs = timeout(Duration::from_secs(10), lookup_host((host_clean, port)))
        .await
        .map_err(|_| "Could not resolve the server address (timed out).".to_string())?
        .map_err(|e| format!("Could not resolve the server address: {}", e))?;
    if is_cancelled(guard) {
        return Err("Join cancelled.".to_string());
    }
    let addr = addrs
        .next()
        .ok_or_else(|| "Could not resolve the server address.".to_string())?;

    let bind_addr = if addr.is_ipv6() { "[::]:0" } else { "0.0.0.0:0" };
    let socket = UdpSocket::bind(bind_addr)
        .await
        .map_err(|e| format!("Could not open the authentication socket: {}", e))?;
    socket
        .connect(addr)
        .await
        .map_err(|e| format!("Could not reach the server: {}", e))?;

    let packet = auth_check_packet(password);
    let mut next_send = Instant::now();
    let mut buf = [0u8; 2048];

    loop {
        if is_cancelled(guard) {
            return Err("Join cancelled.".to_string());
        }
        let now = Instant::now();
        if now >= deadline {
            return Err("The server did not confirm the password within 60 seconds (timed out).".to_string());
        }
        if now >= next_send {
            socket
                .send(&packet)
                .await
                .map_err(|e| format!("Could not send the authentication request: {}", e))?;
            next_send = now + Duration::from_secs(1);
        }
        let wait = next_send
            .saturating_duration_since(now)
            .min(Duration::from_millis(100))
            .min(deadline.saturating_duration_since(now));
        match timeout(wait, socket.recv(&mut buf)).await {
            Ok(Ok(n)) => {
                let b = &buf[..n];
                if b.len() < 3 || b[..2] != MAGIC {
                    continue;
                }
                match b[2] {
                    AUTH_REPLY => {
                        if b.len() < 5 {
                            return Err("Malformed authentication response from server.".to_string());
                        }
                        let ok = b[3];
                        if ok > 1 {
                            return Err("Malformed authentication response from server.".to_string());
                        }
                        let reason = parse_reason(b, 4)
                            .ok_or_else(|| "Malformed authentication response from server.".to_string())?;
                        if ok == 1 {
                            if reason.is_empty() {
                                return Err("Malformed authentication response from server.".to_string());
                            }
                            return Ok(());
                        }
                        return Err(format!(
                            "Server rejected password: {}",
                            if reason.is_empty() { "incorrect password" } else { reason.as_str() }
                        ));
                    }
                    REFUSE => {
                        let reason = parse_reason(b, 3).unwrap_or_else(|| "connection refused".to_string());
                        return Err(format!("Server refused connection: {}", reason));
                    }
                    _ => {}
                }
            }
            Ok(Err(e)) => return Err(format!("Authentication connection failed: {}", e)),
            Err(_) => {}
        }
    }
}

/// Simple "Hello" handshake that replaces the timed-out password preflight.
///
/// The launcher sends a plaintext `Hello` datagram to `host:HELLO_PORT` and
/// waits for the server to reply `Hello`. No password is sent or checked; this
/// is just a reachability handshake so a join is not blocked by a silent
/// password check on a different port.
pub async fn confirm_hello(host: &str, port: u16) -> Result<(), String> {
    let deadline = Instant::now() + HELLO_TIMEOUT;
    let host_clean = host.trim().trim_start_matches('[').trim_end_matches(']');
    let mut addrs = timeout(Duration::from_secs(10), lookup_host((host_clean, port)))
        .await
        .map_err(|_| "Could not resolve the server address (timed out).".to_string())?
        .map_err(|e| format!("Could not resolve the server address: {}", e))?;
    let addr = addrs.next().ok_or_else(|| "Could not resolve the server address.".to_string())?;

    let bind_addr = if addr.is_ipv6() { "[::]:0" } else { "0.0.0.0:0" };
    let socket = UdpSocket::bind(bind_addr)
        .await
        .map_err(|e| format!("Could not open the hello socket: {}", e))?;
    socket
        .connect(addr)
        .await
        .map_err(|e| format!("Could not reach the server: {}", e))?;

    let mut buf = [0u8; 2048];
    loop {
        let now = Instant::now();
        if now >= deadline {
            return Err("The server did not reply with Hello within 10 seconds (timed out).".to_string());
        }
        socket.send(HELLO_MSG).await.map_err(|e| format!("Could not send hello: {}", e))?;
        let wait = deadline.saturating_duration_since(now).min(Duration::from_millis(100));
        match timeout(wait, socket.recv(&mut buf)).await {
            Ok(Ok(n)) => {
                if &buf[..n] == HELLO_MSG {
                    return Ok(());
                }
            }
            Ok(Err(e)) => return Err(format!("Hello connection failed: {}", e)),
            Err(_) => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hash_is_lowercase_sha256_hex() {
        let h = password_hash_hex("s3cret");
        assert_eq!(h.len(), 64);
        assert!(h.bytes().all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase()));
        assert_eq!(&h[..16], "1ec1c26b50d5d3c5");
    }

    #[test]
    fn auth_check_packet_layout() {
        let p = auth_check_packet("pw");
        assert_eq!(&p[..3], &[b'V', b'M', AUTH_CHECK]);
        assert_eq!(p[3], 64);
        assert_eq!(p.len(), 3 + 1 + 64);
    }

    #[test]
    fn overlapping_joins_are_rejected_and_guard_resets_state() {
        let control = new_join_control();
        let guard = begin_join(&control).expect("first join");
        assert!(begin_join(&control).is_err(), "overlapping join must be rejected");
        drop(guard);
        let guard2 = begin_join(&control).expect("state resets after a failed attempt");
        drop(guard2);
    }

    #[test]
    fn cancellation_marks_only_the_active_join_and_resets_on_drop() {
        let control = new_join_control();
        assert!(!cancel_join(&control).unwrap(), "nothing active to cancel");
        let guard = begin_join(&control).unwrap();
        assert!(cancel_join(&control).unwrap());
        assert!(is_cancelled(&guard));
        drop(guard);
        let guard2 = begin_join(&control).unwrap();
        assert!(!is_cancelled(&guard2), "new attempt starts uncancelled");
    }
}
