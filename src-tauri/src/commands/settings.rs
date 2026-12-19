//! Settings commands

use std::path::PathBuf;

use anyhow::Result;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

use crate::LauncherSettings;
use crate::LauncherState;

pub fn config_dir() -> PathBuf {
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("alt-vi-launcher")
}

pub fn settings_file_path() -> PathBuf {
    config_dir().join("settings.json")
}

/// Persist launcher settings to disk.
pub fn persist_settings(settings: &LauncherSettings) -> Result<(), String> {
    let dir = config_dir();
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed to create config directory: {}", e))?;

    let json = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("Failed to serialize settings: {}", e))?;

    std::fs::write(settings_file_path(), json)
        .map_err(|e| format!("Failed to write settings file: {}", e))?;
    Ok(())
}

/// Load settings from disk, falling back to defaults when missing/corrupt.
pub fn load_settings_from_disk() -> LauncherSettings {
    let path = settings_file_path();
    match std::fs::read_to_string(&path) {
        Ok(content) => match serde_json::from_str::<LauncherSettings>(&content) {
            Ok(settings) => settings,
            Err(e) => {
                tracing::warn!("Failed to parse settings file {}: {}", path.display(), e);
                LauncherSettings::default()
            }
        },
        Err(_) => LauncherSettings::default(),
    }
}

#[tauri::command]
pub async fn get_settings(state: State<'_, LauncherState>) -> Result<LauncherSettings, String> {
    let settings = state.settings.lock().unwrap().clone();
    Ok(settings)
}

#[tauri::command]
pub async fn save_settings(
    state: State<'_, LauncherState>,
    mut settings: LauncherSettings,
) -> Result<(), String> {
    // Graphics settings are written through `set_graphics_settings` (which also
    // syncs VODKA's settings.ini). Keep the backend copy authoritative so saving
    // unrelated launcher settings never clobbers them with stale frontend data.
    {
        let state_settings = state.settings.lock().unwrap();
        settings.graphics = state_settings.graphics.clone();
    }
    persist_settings(&settings)?;
    let mut state_settings = state.settings.lock().unwrap();
    *state_settings = settings;
    Ok(())
}

#[tauri::command]
pub async fn reset_settings(state: State<'_, LauncherState>) -> Result<(), String> {
    let defaults = LauncherSettings::default();
    persist_settings(&defaults)?;
    let mut settings = state.settings.lock().unwrap();
    *settings = defaults;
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

// Re-exported types for other command modules
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct SettingsPatch(pub serde_json::Value);

/// Detected host build resources shown in the first-run setup wizard and
/// Settings > Build & Performance.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct SystemResources {
    /// Logical CPU threads available on this machine.
    pub cpu_threads: u32,
    /// Recommended parallel job count for local build scripts.
    pub recommended_jobs: u32,
    /// Recommended shader-preparation worker count (VODKA caps pipelines at 24).
    pub recommended_worker_threads: u32,
}

#[tauri::command]
pub async fn get_system_resources() -> Result<SystemResources, String> {
    let cpu = std::thread::available_parallelism()
        .map(|n| n.get() as u32)
        .unwrap_or(4)
        .max(1);
    Ok(SystemResources {
        cpu_threads: cpu,
        recommended_jobs: cpu,
        recommended_worker_threads: cpu.min(24),
    })
}
