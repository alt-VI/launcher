//! VI:MP multiplayer integration

use std::collections::HashMap;
use std::path::PathBuf;
use anyhow::Result;
use chrono;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use tokio::sync::mpsc;
use tokio_tungstenite::{connect_async, tungstenite::protocol::Message};
use futures_util::{SinkExt, StreamExt};

use crate::mp::types::*;

/// Server list source. Locked to the alt-VI/masterlist GitHub repository
/// (`servers.json`); the legacy `masterlist.vimp.app` API is never queried.
/// See `crate::mp::masterlist::fetch_masterlist` for the active browser.
pub fn masterlist_url() -> String {
    crate::mp::masterlist::DEFAULT_MASTERLIST_URL.to_string()
}

/// Resources API URL - uses VI:MP's public resources (https://resources.vimp.app)
/// Can be overridden via RESOURCES_URL environment variable for alt-VI deployment
pub fn resources_url() -> String {
    std::env::var("RESOURCES_URL")
        .unwrap_or_else(|_| "https://resources.vimp.app".to_string())
}

pub struct VimpClient {
    client: Client,
    server_info: Option<ServerInfo>,
    ws_sender: Option<mpsc::UnboundedSender<Message>>,
    event_tx: mpsc::UnboundedSender<VimpEvent>,
}

#[derive(Debug, Clone)]
pub enum VimpEvent {
    Connected,
    Disconnected,
    PlayerJoined(Player),
    PlayerLeft(u32),
    ChatMessage(ChatMessage),
    VoiceData { from: u32, data: Vec<u8> },
    EntitySync(EntityUpdate),
    ServerInfo(ServerInfo),
    Error(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EntityUpdate {
    pub entity_id: u32,
    pub entity_type: EntityType,
    pub position: [f32; 3],
    pub rotation: [f32; 4],
    pub velocity: [f32; 3],
}



impl VimpClient {
    pub fn new(event_tx: mpsc::UnboundedSender<VimpEvent>) -> Self {
        Self {
            client: Client::new(),
            server_info: None,
            ws_sender: None,
            event_tx,
        }
    }
    
    pub async fn fetch_server_list(&self) -> Result<Vec<Server>> {
        let response = crate::mp::masterlist::fetch_masterlist().await;
        if let Some(error) = response.error {
            anyhow::bail!("{}", error);
        }
        Ok(response.servers.into_iter()
            .filter(|s| s.normalized_backend() == "vimp")
            .map(|s| Server {
                id: s.id, name: s.name, host: s.host, port: s.port,
                players: 0, max_players: s.max_players.unwrap_or(0),
                gamemode: s.gamemode.unwrap_or_default(), map: s.map.unwrap_or_default(),
                ping: 0, version: s.version.unwrap_or_default(), passworded: s.passworded,
                language: String::new(), featured: s.featured, tags: s.tags,
            }).collect())
    }
    
    pub async fn fetch_server_info(&self, server_id: &str) -> Result<ServerInfo> {
        let server = self.fetch_server_list().await?.into_iter()
            .find(|server| server.id == server_id)
            .ok_or_else(|| anyhow::anyhow!("Server not found in masterlist"))?;
        Ok(ServerInfo {
            id: server.id.clone(), name: server.name.clone(), server,
            players: Vec::new(), rules: Default::default(), resources: Vec::new(),
        })
    }
    
    pub async fn connect(&mut self, server: &Server, username: &str, password: Option<&str>) -> Result<()> {
        // Get server info first
        let info = self.fetch_server_info(&server.id).await?;
        self.server_info = Some(info.clone());
        
        // Notify UI
        self.event_tx.send(VimpEvent::ServerInfo(info.clone())).ok();
        
        // Connect to game server via WebSocket (VI:MP protocol)
        let ws_url = format!("ws://{}:{}/vimp", server.host, server.port);
        let (ws_stream, _) = connect_async(&ws_url).await?;
        let (mut write, mut read) = ws_stream.split();
        
        let (tx, mut rx) = mpsc::unbounded_channel();
        self.ws_sender = Some(tx);
        
        // Send authentication
        let auth_msg = serde_json::json!({
            "type": "auth",
            "username": username,
            "password": password,
            "version": env!("CARGO_PKG_VERSION"),
        });
        write.send(Message::Text(auth_msg.to_string())).await?;
        
        // Spawn reader task
        let event_tx = self.event_tx.clone();
        tokio::spawn(async move {
            while let Some(msg) = read.next().await {
                match msg {
                    Ok(Message::Text(text)) => {
                        if let Ok(event) = parse_server_message(&text) {
                            event_tx.send(event).ok();
                        }
                    }
                    Ok(Message::Binary(data)) => {
                        // Handle binary protocol (voice, entity sync)
                        if let Ok(event) = parse_binary_message(&data) {
                            event_tx.send(event).ok();
                        }
                    }
                    Err(e) => {
                        event_tx.send(VimpEvent::Error(e.to_string())).ok();
                        break;
                    }
                    _ => {}
                }
            }
            event_tx.send(VimpEvent::Disconnected).ok();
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
        
        self.event_tx.send(VimpEvent::Connected).ok();
        Ok(())
    }
    
    pub async fn disconnect(&mut self) {
        if let Some(tx) = &self.ws_sender {
            let disconnect_msg = serde_json::json!({ "type": "disconnect" });
            tx.send(Message::Text(disconnect_msg.to_string())).ok();
        }
        self.ws_sender = None;
        self.server_info = None;
        self.event_tx.send(VimpEvent::Disconnected).ok();
    }
    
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
    
    pub fn get_server_info(&self) -> Option<&ServerInfo> {
        self.server_info.as_ref()
    }
}

fn parse_server_message(text: &str) -> Result<VimpEvent> {
    let value: serde_json::Value = serde_json::from_str(text)?;
    
    let event_type = value["type"].as_str().unwrap_or("");
    
    match event_type {
        "player_joined" => {
            let player: Player = serde_json::from_value(value["player"].clone())?;
            Ok(VimpEvent::PlayerJoined(player))
        }
        "player_left" => {
            let id = value["id"].as_u64().unwrap_or(0) as u32;
            Ok(VimpEvent::PlayerLeft(id))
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
            Ok(VimpEvent::ChatMessage(msg))
        }
        "entity_sync" => {
            let update: EntityUpdate = serde_json::from_value(value["entity"].clone())?;
            Ok(VimpEvent::EntitySync(update))
        }
        "server_info" => {
            let info: ServerInfo = serde_json::from_value(value["info"].clone())?;
            Ok(VimpEvent::ServerInfo(info))
        }
        "error" => {
            let msg = value["message"].as_str().unwrap_or("Unknown error").to_string();
            Ok(VimpEvent::Error(msg))
        }
        _ => Err(anyhow::anyhow!("Unknown message type: {}", event_type)),
    }
}

fn parse_binary_message(data: &[u8]) -> Result<VimpEvent> {
    // VI:MP binary protocol parsing
    // This would parse the actual binary protocol used by VI:MP
    // For now, return an error to indicate not implemented
    Err(anyhow::anyhow!("Binary message parsing not implemented"))
}

pub async fn download_resource(resource_name: &str, dest: &PathBuf) -> Result<()> {
    let client = Client::new();
    let url = format!("{}/api/resources/{}/download", resources_url(), resource_name);
    
    let response = client.get(&url).send().await?;
    
    if !response.status().is_success() {
        anyhow::bail!("Failed to download resource: {}", response.status());
    }
    
    let bytes = response.bytes().await?;
    tokio::fs::write(dest, bytes).await?;
    
    Ok(())
}

pub async fn search_resources(query: &str) -> Result<Vec<Resource>> {
    let client = Client::new();
    let url = format!("{}/api/resources/search?q={}", resources_url(), urlencoding::encode(query));
    
    let response = client.get(&url).send().await?;
    
    if !response.status().is_success() {
        anyhow::bail!("Failed to search resources: {}", response.status());
    }
    
    let resources: Vec<Resource> = response.json().await?;
    Ok(resources)
}
