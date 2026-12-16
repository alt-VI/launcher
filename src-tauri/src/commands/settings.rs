//! Settings commands

use std::sync::Mutex;

use anyhow::Result;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

use crate::LauncherSettings;
use crate::LauncherState;

#[tauri::command]
pub async fn get_settings(state: State<'_, LauncherState>) -> Result<LauncherSettings, String> {
    let settings = state.settings.lock().unwrap().clone();
    Ok(settings)
}

#[tauri::command]
pub async fn save_settings(
    state: State<'_, LauncherState>,
    settings: LauncherSettings,
) -> Result<(), String> {
    let mut state_settings = state.settings.lock().unwrap();
    *state_settings = settings.clone();
    
    let config_dir = dirs::config_dir()
        .ok_or("Could not find config directory")?
        .join("alt-vi-launcher");
    
    std::fs::create_dir_all(&config_dir)
        .map_err(|e| format!("Failed to create config directory: {}", e))?;
    
    let settings_file = config_dir.join("settings.json");
    let json = serde_json::to_string_pretty(&settings)
        .map_err(|e| format!("Failed to serialize settings: {}", e))?;
    
    std::fs::write(&settings_file, json)
        .map_err(|e| format!("Failed to write settings file: {}", e))?;
    
    Ok(())
}

#[tauri::command]
pub async fn reset_settings(state: State<'_, LauncherState>) -> Result<(), String> {
    let mut settings = state.settings.lock().unwrap();
    *settings = LauncherSettings::default();
    
    let config_dir = dirs::config_dir()
        .ok_or("Could not find config directory")?
        .join("alt-vi-launcher");
    
    let settings_file = config_dir.join("settings.json");
    if settings_file.exists() {
        std::fs::remove_file(&settings_file)
            .map_err(|e| format!("Failed to remove settings file: {}", e))?;
    }
    
    Ok(())
}

#[tauri::command]
pub async fn select_game_directory(app: AppHandle) -> Result<Option<String>, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .set_title("Select GTA VI Installation Directory")
        .pick_folder(move |result| {
            let _ = tx.send(result.map(|p| p.to_string()));
        });
    
    Ok(rx.await.unwrap_or(None))
}

#[tauri::command]
pub async fn select_vodka_directory(app: AppHandle) -> Result<Option<String>, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .set_title("Select VODKA Installation Directory")
        .pick_folder(move |result| {
            let _ = tx.send(result.map(|p| p.to_string()));
        });
    
    Ok(rx.await.unwrap_or(None))
}