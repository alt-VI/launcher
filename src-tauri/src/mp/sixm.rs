//! SixM Online multiplayer integration
//!
//! Implements the SixM Online protocol:
//! - PKCE authentication flow with auth.sixm.win
//! - Session management (freeroam, marina spawn, player sync)
//! - Character/profile system
//! - Server browser for SixM servers

use std::collections::HashMap;
use std::path::PathBuf;
use std::time::{Duration, Instant};
use std::sync::Arc;

use anyhow::{Result, Context};
use chrono;
use reqwest::{Client, header::HeaderMap};
use serde::{Deserialize, Serialize};
use tokio::sync::{mpsc, RwLock};
use tokio_tungstenite::{connect_async, tungstenite::protocol::Message};
use futures_util::{SinkExt, StreamExt};
use url::Url;

use base64::Engine as _;
use crate::mp::types::{*, EntityUpdate};

// SixM API endpoints
const SIXM_AUTH_URL: &str = "https://auth.sixm.win";
const SIXM_API_URL: &str = "https://api.sixm.win";

/// SixM authentication tokens
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SixMAuthTokens {
    pub access_token: String,
    pub refresh_token: String,
    pub expires_at: chrono::DateTime<chrono::Utc>,
    pub expires_in: Option<u64>,
    pub token_type: String,
    pub scope: String,
}

impl SixMAuthTokens {
    pub fn is_expired(&self) -> bool {
        chrono::Utc::now() >= self.expires_at - Duration::from_secs(60)
    }
}

/// SixM user profile
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SixMProfile {
    pub id: String,
    pub username: String,
    pub email: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub verified: bool,
}

/// SixM session state
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SixMSession {
    pub server_id: String,
    pub character_id: String,
    pub spawn_position: [f32; 3],
    pub spawn_rotation: [f32; 4],
    pub health: f32,
    pub armor: f32,
    pub money: i64,
    pub job: Option<String>,
    pub inventory: HashMap<String, i32>,
    pub connected_at: chrono::DateTime<chrono::Utc>,
}

/// SixM character
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SixMCharacter {
    pub id: String,
    pub name: String,
    pub gender: String, // "male" or "female"
    pub appearance: serde_json::Value, // Clothing, tattoos, etc.
    pub stats: serde_json::Value,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub last_played: chrono::DateTime<chrono::Utc>,
}

/// SixM server from masterlist
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SixMServer {
    pub id: String,
    pub name: String,
    pub host: String,
    pub port: u16,
    pub players: u32,
    pub max_players: u32,
    pub gamemode: String,
    pub map: String,
    pub region: String,
    pub tags: Vec<String>,
    pub featured: bool,
    pub version: String,
    pub passworded: bool,
    pub backend: String, // Always "sixm"
}

impl SixMServer {
    pub fn address(&self) -> String {
        if self.host.contains(':') && !self.host.starts_with('[') {
            format!("[{}]:{}", self.host, self.port)
        } else {
            format!("{}:{}", self.host, self.port)
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum SixMEvent {
    Authenticated(SixMProfile),
    TokenRefreshed,
    SessionStarted(SixMSession),
    SessionEnded,
    ServerListUpdated(Vec<SixMServer>),
    ServerInfo(SixMServer),
    PlayerJoined(Player),
    PlayerLeft(u32),
    ChatMessage(ChatMessage),
    VoiceData { from: u32, data: Vec<u8> },
    EntitySync(EntityUpdate),
    Error(String),
}

pub struct SixMClient {
    client: Client,
    auth_tokens: Arc<RwLock<Option<SixMAuthTokens>>>,
    profile: Arc<RwLock<Option<SixMProfile>>>,
    session: Arc<RwLock<Option<SixMSession>>>,
    characters: Arc<RwLock<Vec<SixMCharacter>>>,
    servers: Arc<RwLock<Vec<SixMServer>>>,
    ws_sender: Option<mpsc::UnboundedSender<Message>>,
    event_tx: mpsc::UnboundedSender<SixMEvent>,
    pkce_verifier: Option<String>,
}

impl SixMClient {
    pub fn new(event_tx: mpsc::UnboundedSender<SixMEvent>) -> Self {
        Self {
            client: Client::builder()
                .timeout(Duration::from_secs(10))
                .user_agent(format!("alt-VI-Launcher/{}", env!("CARGO_PKG_VERSION")))
                .build()
                .expect("Failed to create HTTP client"),
            auth_tokens: Arc::new(RwLock::new(None)),
            profile: Arc::new(RwLock::new(None)),
            session: Arc::new(RwLock::new(None)),
            characters: Arc::new(RwLock::new(Vec::new())),
            servers: Arc::new(RwLock::new(Vec::new())),
            ws_sender: None,
            event_tx,
            pkce_verifier: None,
        }
    }

    // ========================================================================
    // Authentication (PKCE flow)
    // ========================================================================

    /// Generate PKCE code verifier and challenge
    fn generate_pkce() -> (String, String) {
        use rand::Rng;
        let verifier: String = rand::thread_rng()
            .sample_iter(&rand::distributions::Alphanumeric)
            .take(64)
            .map(char::from)
            .collect();
        
        use sha2::{Digest, Sha256};
        let challenge = base64::engine::general_purpose::URL_SAFE_NO_PAD
            .encode(&Sha256::digest(verifier.as_bytes()));
        
        (verifier, challenge)
    }

    /// Start PKCE authentication flow
    /// Returns the authorization URL to open in browser
    pub async fn start_auth(&mut self) -> Result<String> {
        let (verifier, challenge) = Self::generate_pkce();
        self.pkce_verifier = Some(verifier);

        let redirect_uri = "alt-vi://auth/callback";
        let state = uuid::Uuid::new_v4().to_string();
        
        let auth_url = format!(
            "{}/oauth/authorize?client_id=alt-vi-launcher&redirect_uri={}&response_type=code&scope=profile+servers+characters&state={}&code_challenge={}&code_challenge_method=S256",
            SIXM_AUTH_URL,
            urlencoding::encode(redirect_uri),
            state,
            challenge,
        );

        Ok(auth_url)
    }

    /// Handle OAuth callback with authorization code
    pub async fn handle_callback(&self, code: &str) -> Result<SixMAuthTokens> {
        let verifier = self.pkce_verifier.as_ref()
            .ok_or_else(|| anyhow::anyhow!("PKCE verifier not found"))?;

        let redirect_uri = "alt-vi://auth/callback";
        
        let mut params = HashMap::new();
        params.insert("grant_type", "authorization_code");
        params.insert("code", code);
        params.insert("redirect_uri", redirect_uri);
        params.insert("code_verifier", verifier);
        params.insert("client_id", "alt-vi-launcher");

        let response = self.client
            .post(&format!("{}/oauth/token", SIXM_AUTH_URL))
            .form(&params)
            .send()
            .await?;

        if !response.status().is_success() {
            let err = response.text().await.unwrap_or_default();
            anyhow::bail!("Token exchange failed: {}", err);
        }

        let mut tokens: SixMAuthTokens = response.json().await?;
        tokens.expires_at = chrono::Utc::now() + Duration::from_secs(tokens.expires_in.unwrap_or(3600));
        
        *self.auth_tokens.write().await = Some(tokens.clone());
        
        // Fetch profile after auth
        self.fetch_profile().await?;
        
        Ok(tokens)
    }

    /// Refresh access token
    pub async fn refresh_token(&self) -> Result<SixMAuthTokens> {
        let tokens = self.auth_tokens.read().await
            .as_ref()
            .ok_or_else(|| anyhow::anyhow!("No refresh token available"))?
            .refresh_token.clone();

        let mut params: HashMap<&str, &str> = HashMap::new();
        params.insert("grant_type", "refresh_token");
        params.insert("refresh_token", &tokens);
        params.insert("client_id", "alt-vi-launcher");

        let response = self.client
            .post(&format!("{}/oauth/token", SIXM_AUTH_URL))
            .form(&params)
            .send()
            .await?;

        if !response.status().is_success() {
            // Clear tokens on failure
            *self.auth_tokens.write().await = None;
            *self.profile.write().await = None;
            anyhow::bail!("Token refresh failed");
        }

        let mut new_tokens: SixMAuthTokens = response.json().await?;
        new_tokens.expires_at = chrono::Utc::now() + Duration::from_secs(new_tokens.expires_in.unwrap_or(3600));
        
        *self.auth_tokens.write().await = Some(new_tokens.clone());
        self.event_tx.send(SixMEvent::TokenRefreshed).ok();
        
        Ok(new_tokens)
    }

    /// Get valid access token (refresh if needed)
    async fn get_access_token(&self) -> Result<String> {
        let mut tokens = self.auth_tokens.write().await;
        if let Some(ref mut t) = *tokens {
            if t.is_expired() {
                drop(tokens);
                let new = self.refresh_token().await?;
                return Ok(new.access_token);
            }
            Ok(t.access_token.clone())
        } else {
            anyhow::bail!("Not authenticated")
        }
    }

    // ========================================================================
    // Profile & Characters
    // ========================================================================

    async fn fetch_profile(&self) -> Result<()> {
        let token = self.get_access_token().await?;
        let response = self.client
            .get(&format!("{}/api/profile", SIXM_API_URL))
            .bearer_auth(token)
            .send()
            .await?;

        if response.status().is_success() {
            let profile: SixMProfile = response.json().await?;
            *self.profile.write().await = Some(profile.clone());
            self.event_tx.send(SixMEvent::Authenticated(profile)).ok();
        }
        Ok(())
    }

    pub async fn fetch_characters(&self) -> Result<Vec<SixMCharacter>> {
        let token = self.get_access_token().await?;
        let response = self.client
            .get(&format!("{}/api/characters", SIXM_API_URL))
            .bearer_auth(token)
            .send()
            .await?;

        if response.status().is_success() {
            let chars: Vec<SixMCharacter> = response.json().await?;
            *self.characters.write().await = chars.clone();
            Ok(chars)
        } else {
            Ok(Vec::new())
        }
    }

    pub async fn create_character(&self, name: &str, gender: &str, appearance: serde_json::Value) -> Result<SixMCharacter> {
        let token = self.get_access_token().await?;
        let response = self.client
            .post(&format!("{}/api/characters", SIXM_API_URL))
            .bearer_auth(token)
            .json(&serde_json::json!({
                "name": name,
                "gender": gender,
                "appearance": appearance,
            }))
            .send()
            .await?;

        if response.status().is_success() {
            let char: SixMCharacter = response.json().await?;
            self.characters.write().await.push(char.clone());
            Ok(char)
        } else {
            let err = response.text().await.unwrap_or_default();
            anyhow::bail!("Character creation failed: {}", err)
        }
    }

    pub async fn delete_character(&self, character_id: &str) -> Result<()> {
        let token = self.get_access_token().await?;
        let response = self.client
            .delete(&format!("{}/api/characters/{}", SIXM_API_URL, character_id))
            .bearer_auth(token)
            .send()
            .await?;

        if response.status().is_success() {
            self.characters.write().await.retain(|c| c.id != character_id);
            Ok(())
        } else {
            anyhow::bail!("Character deletion failed")
        }
    }

    // ========================================================================
    // Server Browser
    // ========================================================================

    pub async fn fetch_server_list(&self) -> Result<Vec<SixMServer>> {
        let response = crate::mp::masterlist::fetch_masterlist().await;
        if let Some(error) = response.error {
            anyhow::bail!("{}", error);
        }
        let servers: Vec<SixMServer> = response.servers.into_iter()
            .filter(|s| s.normalized_backend() == "sixm")
            .map(|s| SixMServer {
                id: s.id, name: s.name, host: s.host, port: s.port,
                players: 0, max_players: s.max_players.unwrap_or(0),
                gamemode: s.gamemode.unwrap_or_default(), map: s.map.unwrap_or_default(),
                region: s.region.unwrap_or_default(), tags: s.tags, featured: s.featured,
                version: s.version.unwrap_or_default(), passworded: s.passworded,
                backend: "sixm".into(),
            }).collect();
        *self.servers.write().await = servers.clone();
        self.event_tx.send(SixMEvent::ServerListUpdated(servers.clone())).ok();
        Ok(servers)
    }

    pub async fn fetch_server_info(&self, server_id: &str) -> Result<SixMServer> {
        let server = self.fetch_server_list().await?.into_iter()
            .find(|server| server.id == server_id)
            .ok_or_else(|| anyhow::anyhow!("Server not found in masterlist"))?;
        self.event_tx.send(SixMEvent::ServerInfo(server.clone())).ok();
        Ok(server)
    }

    // ========================================================================
    // Session Management (Freeroam)
    // ========================================================================

    /// Join a SixM freeroam session
    /// Spawns at marina, syncs players/entities, starts voice
    pub async fn join_freeroam(
        &mut self,
        server: &SixMServer,
        character_id: &str,
    ) -> Result<SixMSession> {
        let token = self.get_access_token().await?;
        
        // Request session creation from SixM backend
        let response = self.client
            .post(&format!("{}/api/session/freeroam", SIXM_API_URL))
            .bearer_auth(token)
            .json(&serde_json::json!({
                "server_id": server.id,
                "character_id": character_id,
            }))
            .send()
            .await?;

        if !response.status().is_success() {
            let err = response.text().await.unwrap_or_default();
            anyhow::bail!("Session creation failed: {}", err);
        }

        let mut session: SixMSession = response.json().await?;
        session.connected_at = chrono::Utc::now();
        
        *self.session.write().await = Some(session.clone());
        self.event_tx.send(SixMEvent::SessionStarted(session.clone())).ok();

        // Connect to game server WebSocket for real-time sync
        self.connect_game_server(&server.address(), character_id).await?;

        Ok(session)
    }

    /// Leave current session
    pub async fn leave_session(&mut self) -> Result<()> {
        if let Some(session) = self.session.read().await.as_ref() {
            let token = self.get_access_token().await?;
            let _ = self.client
                .delete(&format!("{}/api/session/{}", SIXM_API_URL, session.server_id))
                .bearer_auth(token)
                .send()
                .await;
        }

        self.disconnect_game_server().await;
        *self.session.write().await = None;
        self.event_tx.send(SixMEvent::SessionEnded).ok();
        Ok(())
    }

    /// Get current session
    pub async fn get_session(&self) -> Option<SixMSession> {
        self.session.read().await.clone()
    }

    // ========================================================================
    // Game Server WebSocket Connection
    // ========================================================================

    async fn connect_game_server(&mut self, address: &str, character_id: &str) -> Result<()> {
        let ws_url = format!("wss://{}/sixm", address);
        let (ws_stream, _) = connect_async(&ws_url).await?;
        let (mut write, mut read) = ws_stream.split();

        let (tx, mut rx) = mpsc::unbounded_channel();
        self.ws_sender = Some(tx);

        // Send authentication
        let token = self.get_access_token().await?;
        let auth_msg = serde_json::json!({
            "type": "auth",
            "token": token,
            "character_id": character_id,
            "version": env!("CARGO_PKG_VERSION"),
        });
        write.send(Message::Text(auth_msg.to_string())).await?;

        // Spawn reader task
        let event_tx = self.event_tx.clone();
        tokio::spawn(async move {
            while let Some(msg) = read.next().await {
                match msg {
                    Ok(Message::Text(text)) => {
                        if let Ok(event) = parse_sixm_message(&text) {
                            event_tx.send(event).ok();
                        }
                    }
                    Ok(Message::Binary(data)) => {
                        if let Ok(event) = parse_sixm_binary(&data) {
                            event_tx.send(event).ok();
                        }
                    }
                    Err(e) => {
                        event_tx.send(SixMEvent::Error(e.to_string())).ok();
                        break;
                    }
                    _ => {}
                }
            }
            event_tx.send(SixMEvent::SessionEnded).ok();
        });

        // Spawn writer task
        let mut write = write;
        tokio::spawn(async move {
            while let Some(msg) = rx.recv().await {
                if write.send(msg).await.is_err() {
                    break;
                }
            }
        });

        Ok(())
    }

    async fn disconnect_game_server(&mut self) {
        if let Some(tx) = self.ws_sender.take() {
            let disconnect_msg = serde_json::json!({ "type": "disconnect" });
            tx.send(Message::Text(disconnect_msg.to_string())).ok();
        }
    }

    // ========================================================================
    // Chat & Voice
    // ========================================================================

    pub fn send_chat(&self, message: &str, channel: &ChatChannel) {
        if let Some(tx) = &self.ws_sender {
            let msg = serde_json::json!({
                "type": "chat",
                "message": message,
                "channel": format!("{:?}", channel).to_lowercase(),
            });
            tx.send(Message::Text(msg.to_string())).ok();
        }
    }

    pub fn send_voice(&self, data: Vec<u8>) {
        if let Some(tx) = &self.ws_sender {
            tx.send(Message::Binary(data)).ok();
        }
    }

    // ========================================================================
    // Utility
    // ========================================================================

    pub fn is_authenticated(&self) -> bool {
        self.auth_tokens.try_read().map(|t| t.is_some()).unwrap_or(false)
    }

    pub fn get_profile(&self) -> Option<SixMProfile> {
        self.profile.try_read().ok().and_then(|p| p.clone())
    }

    pub fn get_servers(&self) -> Vec<SixMServer> {
        self.servers.try_read().ok().map(|s| s.clone()).unwrap_or_default()
    }
}

// SixM message parsing
fn parse_sixm_message(text: &str) -> Result<SixMEvent> {
    let value: serde_json::Value = serde_json::from_str(text)?;
    let event_type = value["type"].as_str().unwrap_or("");

    match event_type {
        "session_started" => {
            let session: SixMSession = serde_json::from_value(value["session"].clone())?;
            Ok(SixMEvent::SessionStarted(session))
        }
        "session_ended" => Ok(SixMEvent::SessionEnded),
        "player_joined" => {
            let player: Player = serde_json::from_value(value["player"].clone())?;
            Ok(SixMEvent::PlayerJoined(player))
        }
        "player_left" => {
            let id = value["id"].as_u64().unwrap_or(0) as u32;
            Ok(SixMEvent::PlayerLeft(id))
        }
        "chat" => {
            let msg = ChatMessage {
                id: value["id"].as_str().unwrap_or("").to_string(),
                from: value["from"].as_str().unwrap_or("").to_string(),
                message: value["message"].as_str().unwrap_or("").to_string(),
                timestamp: chrono::DateTime::parse_from_rfc3339(
                    value["timestamp"].as_str().unwrap_or("")
                ).unwrap_or_default().with_timezone(&chrono::Utc),
                channel: match value["channel"].as_str().unwrap_or("global") {
                    "global" => ChatChannel::Global,
                    "team" => ChatChannel::Team,
                    "local" => ChatChannel::Local,
                    "system" => ChatChannel::System,
                    other => ChatChannel::Whisper(other.to_string()),
                },
            };
            Ok(SixMEvent::ChatMessage(msg))
        }
        "entity_sync" => {
            let update: EntityUpdate = serde_json::from_value(value["entity"].clone())?;
            Ok(SixMEvent::EntitySync(update))
        }
        "server_info" => {
            let info: SixMServer = serde_json::from_value(value["info"].clone())?;
            Ok(SixMEvent::ServerInfo(info))
        }
        "error" => {
            let msg = value["message"].as_str().unwrap_or("Unknown error").to_string();
            Ok(SixMEvent::Error(msg))
        }
        _ => Err(anyhow::anyhow!("Unknown SixM message type: {}", event_type)),
    }
}

fn parse_sixm_binary(data: &[u8]) -> Result<SixMEvent> {
    // SixM binary protocol: [type: u8][length: u32][payload...]
    if data.len() < 5 {
        return Err(anyhow::anyhow!("Binary message too short"));
    }
    
    let msg_type = data[0];
    let length = u32::from_le_bytes([data[1], data[2], data[3], data[4]]) as usize;
    
    if data.len() < 5 + length {
        return Err(anyhow::anyhow!("Binary message truncated"));
    }
    
    let payload = &data[5..5+length];
    
    match msg_type {
        0x01 => { // Voice data
            if payload.len() >= 4 {
                let from = u32::from_le_bytes([payload[0], payload[1], payload[2], payload[3]]);
                let voice_data = payload[4..].to_vec();
                Ok(SixMEvent::VoiceData { from, data: voice_data })
            } else {
                Err(anyhow::anyhow!("Voice packet too short"))
            }
        }
        0x02 => { // Entity sync
            // Parse entity update from payload
            Err(anyhow::anyhow!("Entity sync binary parsing not implemented"))
        }
        _ => Err(anyhow::anyhow!("Unknown SixM binary message type: {}", msg_type)),
    }
}
