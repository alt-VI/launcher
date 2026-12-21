//! alt:VI masterlist commands (server browser locked to alt-VI/masterlist).

use tauri::{AppHandle, State};

use crate::commands::runtime;
use crate::commands::vimp::{launch_with_server, persist_server_store, CustomServer};
use crate::mp::masterlist::{fetch_masterlist, MasterlistResponse, MasterlistServer};
use crate::LauncherState;

/// Return the servers listed in alt-VI/masterlist (`servers.json`).
/// There is no offline fallback: if the endpoint is unreachable, the error is
/// returned and shown to the user.
#[tauri::command]
pub async fn get_masterlist() -> Result<MasterlistResponse, String> {
    fetch_masterlist().await
}

/// Force-refresh the masterlist from alt-VI/masterlist.
/// There is no offline fallback: if the endpoint is unreachable, the error is
/// returned and shown to the user.
#[tauri::command]
pub async fn refresh_masterlist() -> Result<MasterlistResponse, String> {
    fetch_masterlist().await
}

/// Join a server selected from the alt:VI masterlist. Registers the entry in
/// the local store and launches the game through VODKA with the alt:VI
/// connection mod active, auto-connecting to `server.host:server.port`.
#[tauri::command]
pub async fn join_masterlist_server(
    app: AppHandle,
    state: State<'_, LauncherState>,
    server: MasterlistServer,
    username: Option<String>,
    character: Option<String>,
    password: Option<String>,
) -> Result<String, String> {
    if server.host.trim().is_empty() || server.port == 0 {
        return Err("Masterlist entry has no valid address".to_string());
    }

    let backend = server.normalized_backend();
    if crate::mp::masterlist::is_legacy_backend(&backend) {
        let allowed = state.settings.lock().unwrap().allow_legacy_servers;
        if !allowed {
            return Err(format!(
                "'{}' runs a legacy {} backend, which is blocked by default. \
                 alt-VI only connects to alt-VI servers unless you explicitly allow legacy servers in Settings.",
                server.name,
                if backend == "sixm" { "SixM" } else { "alt:VI" }
            ));
        }
    }

    let custom = CustomServer {
        id: format!("masterlist-{}", server.id),
        name: server.name.clone(),
        host: server.host.trim().to_string(),
        port: server.port,
        password: password.clone(),
        gamemode: server.gamemode.clone(),
        map: server.map.clone(),
        backend,
        character: character.clone(),
    };
    let address = custom_address(&custom);

    // Upsert into the local server store and mark it active. Launching still
    // waits for server-confirmed password authentication inside launch_with_server.
    {
        let mut store = state.servers.lock().unwrap().clone();
        if let Some(existing) = store.servers.iter_mut().find(|s| s.id == custom.id) {
            *existing = custom.clone();
        } else {
            store.servers.push(custom.clone());
        }
        store.active_server_id = Some(custom.id.clone());
        persist_server_store(&store)?;
        *state.servers.lock().unwrap() = store;
    }

    // Ask the server to confirm the password BEFORE any game/router launch when protected.
    launch_with_server(
        app,
        state,
        custom,
        username,
        character,
        password,
        server.passworded,
    )
    .await?;

    Ok(address)
}

fn custom_address(server: &CustomServer) -> String {
    if server.host.contains(':') && !server.host.starts_with('[') {
        format!("[{}]:{}", server.host, server.port)
    } else {
        format!("{}:{}", server.host, server.port)
    }
}

/// Return the directory where the embedded runtime payload was extracted.
#[tauri::command]
pub async fn get_runtime_layout() -> Result<runtime::RuntimeLayout, String> {
    runtime::ensure_runtime_layout()
}
