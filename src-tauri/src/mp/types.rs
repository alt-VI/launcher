//! Multiplayer types

use chrono;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Server {
    pub id: String,
    pub name: String,
    pub host: String,
    pub port: u16,
    pub players: u32,
    pub max_players: u32,
    pub gamemode: String,
    pub map: String,
    pub ping: u32,
    pub version: String,
    pub passworded: bool,
    pub language: String,
    pub featured: bool,
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServerInfo {
    pub id: String,
    pub name: String,
    pub server: Server,
    pub players: Vec<Player>,
    pub rules: HashMap<String, String>,
    pub resources: Vec<Resource>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Player {
    pub id: u32,
    pub name: String,
    pub score: i32,
    pub ping: u32,
    pub team: Option<String>,
    pub vehicle: Option<VehicleInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VehicleInfo {
    pub model: String,
    pub seat: i32,
    pub health: f32,
}
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum EntityType {
    Player,
    Vehicle,
    Ped,
    Object,
    Pickup,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EntityUpdate {
    pub entity_id: u32,
    pub entity_type: EntityType,
    pub position: [f32; 3],
    pub rotation: [f32; 4],
    pub velocity: [f32; 3],
}



#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Resource {
    pub name: String,
    pub version: String,
    pub author: String,
    pub description: String,
    pub state: ResourceState,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum ResourceState {
    Stopped,
    Starting,
    Running,
    Stopping,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    pub id: String,
    pub from: String,
    pub message: String,
    pub timestamp: chrono::DateTime<chrono::Utc>,
    pub channel: ChatChannel,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum ChatChannel {
    Global,
    Team,
    Local,
    Whisper(String),
    System,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VoiceSettings {
    pub enabled: bool,
    pub input_device: Option<String>,
    pub output_device: Option<String>,
    pub input_volume: f32,
    pub output_volume: f32,
    pub push_to_talk: bool,
    pub push_to_talk_key: Option<String>,
    pub voice_activation_threshold: f32,
}

impl Default for VoiceSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            input_device: None,
            output_device: None,
            input_volume: 1.0,
            output_volume: 1.0,
            push_to_talk: true,
            push_to_talk_key: Some("V".to_string()),
            voice_activation_threshold: 0.1,
        }
    }
}