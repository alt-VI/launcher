//! Updater commands

use anyhow::Result;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State, Emitter};
use tauri_plugin_updater::UpdaterExt;

use crate::LauncherState;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct UpdateInfo {
    pub version: String,
    pub notes: String,
    pub date: String,
    pub size: u64,
    pub mandatory: bool,
}

#[tauri::command]
pub async fn check_updates(
    app: AppHandle,
    state: State<'_, LauncherState>,
) -> Result<Option<UpdateInfo>, String> {
    let updater = app.updater()
        .map_err(|e| format!("Updater not available: {}", e))?;
    
    match updater.check().await {
        Ok(Some(update)) => Ok(Some(UpdateInfo {
            version: update.version.clone(),
            notes: update.body.clone().unwrap_or_default(),
            date: update.date.map(|d| d.to_string()).unwrap_or_default(),
            size: 0, // Update struct doesn't have size field in Tauri 2
            mandatory: false,
        })),
        Ok(None) => Ok(None),
        Err(e) => Err(format!("Update check failed: {}", e)),
    }
}

#[tauri::command]
pub async fn install_update(
    app: AppHandle,
    state: State<'_, LauncherState>,
) -> Result<(), String> {
    let updater = app.updater()
        .map_err(|e| format!("Updater not available: {}", e))?;
    
    if let Some(update) = updater.check().await.map_err(|e| format!("Update check failed: {}", e))? {
        let mut downloaded = 0u64;
        
        let progress_handle = app.clone();
        update.download_and_install(
            |chunk_length, _content_length| {
                downloaded += chunk_length as u64;
                let progress = 0; // Can't calculate progress without total size
                progress_handle.emit("update-progress", progress).ok();
            },
            || {
                // Install callback
            },
        ).await.map_err(|e| format!("Update installation failed: {}", e))?;
        
        app.emit("update-installed", ()).ok();
    }
    
    Ok(())
}

#[tauri::command]
pub async fn get_current_version() -> Result<String, String> {
    Ok(env!("CARGO_PKG_VERSION").to_string())
}