//! Settings commands

use std::path::PathBuf;
use std::sync::Mutex;

use anyhow::Result;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

use crate::LauncherState;

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct LauncherSettings {
    pub game_install_path: Option<String>,
    pub vodka_path: Option<String>,
    pub theme: String,
    pub language: String,
    pub auto_update: bool,
    pub start_minimized: bool,
    pub close_to_tray: bool,
    pub check_updates_on_start: bool,
    pub vimp_username: Option<String>,
    pub vimp_voice_enabled: bool,
    pub vimp_voice_input_device: Option<String>,
    pub vimp_voice_output_device: Option<String>,
}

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
    
    // Persist to disk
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
    
    // Remove persisted settings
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
    use tauri_plugin_dialog::DialogExt;
    
    let selected = app.dialog()
        .file()
        .set_title("Select GTA VI Installation Directory")
        .pick_folder()
        .await;
    
    Ok(selected.map(|p| p.to_string()))
}

#[tauri::command]
pub async fn select_vodka_directory(app: AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    
    let selected = app.dialog()
        .file()
        .set_title("Select VODKA Installation Directory")
        .pick_folder()
        .await;
    
    Ok(selected.map(|p| p.to_string()))
}