//! Launcher state management

use chrono;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct LauncherState {
    pub current_page: String,
    pub game_status: Option<GameStatus>,
    pub vimp_status: VimpStatus,
    pub settings: LauncherSettings,
    pub notifications: Vec<Notification>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct GameStatus {
    pub installed: bool,
    pub running: bool,
    pub pid: Option<u32>,
    pub version: Option<String>,
    pub vodka_version: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct VimpStatus {
    pub connected: bool,
    pub server: Option<String>,
    pub username: Option<String>,
    pub players: u32,
    pub ping: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct LauncherSettings {
    pub theme: String,
    pub language: String,
    pub auto_update: bool,
    pub start_minimized: bool,
    pub close_to_tray: bool,
    pub check_updates_on_start: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Notification {
    pub id: String,
    pub title: String,
    pub message: String,
    pub level: NotificationLevel,
    pub timestamp: chrono::DateTime<chrono::Utc>,
    pub read: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum NotificationLevel {
    Info,
    Warning,
    Error,
    Success,
}

impl LauncherState {
    pub fn new() -> Self {
        Self::default()
    }
    
    pub fn add_notification(&mut self, notification: Notification) {
        self.notifications.push(notification);
        // Keep only last 100 notifications
        if self.notifications.len() > 100 {
            self.notifications.remove(0);
        }
    }
    
    pub fn mark_notification_read(&mut self, id: &str) {
        if let Some(n) = self.notifications.iter_mut().find(|n| n.id == id) {
            n.read = true;
        }
    }
    
    pub fn clear_notifications(&mut self) {
        self.notifications.clear();
    }
}

pub type SharedState = Arc<Mutex<LauncherState>>;

pub fn create_shared_state() -> SharedState {
    Arc::new(Mutex::new(LauncherState::new()))
}