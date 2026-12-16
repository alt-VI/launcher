//! Launcher event system

use tauri::{AppHandle, Emitter};
use serde::Serialize;

#[derive(Serialize, Clone)]
#[serde(tag = "type", content = "data")]
pub enum LauncherEvent {
    GameLaunched,
    GameExited { code: i32 },
    GameStatusChanged { installed: bool, running: bool },
    VimpConnected { server: String },
    VimpDisconnected,
    VimpPlayerJoined { name: String },
    VimpPlayerLeft { name: String },
    VimpChatMessage { from: String, message: String },
    UpdateAvailable { version: String },
    UpdateProgress { progress: u32 },
    UpdateInstalled,
    UpdateFailed { error: String },
    SettingsChanged,
    ProfileCreated { name: String },
    ProfileDeleted { name: String },
    ResourceInstalled { name: String },
    Error { message: String },
}

pub fn emit_event(app: &AppHandle, event: LauncherEvent) {
    if let Err(e) = app.emit("launcher-event", event) {
        log::warn!("Failed to emit event: {}", e);
    }
}

pub fn emit_game_launched(app: &AppHandle) {
    emit_event(app, LauncherEvent::GameLaunched);
}

pub fn emit_game_exited(app: &AppHandle, code: i32) {
    emit_event(app, LauncherEvent::GameExited { code });
}

pub fn emit_vimp_connected(app: &AppHandle, server: String) {
    emit_event(app, LauncherEvent::VimpConnected { server });
}

pub fn emit_vimp_disconnected(app: &AppHandle) {
    emit_event(app, LauncherEvent::VimpDisconnected);
}

pub fn emit_update_available(app: &AppHandle, version: String) {
    emit_event(app, LauncherEvent::UpdateAvailable { version });
}

pub fn emit_update_progress(app: &AppHandle, progress: u32) {
    emit_event(app, LauncherEvent::UpdateProgress { progress });
}

pub fn emit_error(app: &AppHandle, message: String) {
    emit_event(app, LauncherEvent::Error { message });
}