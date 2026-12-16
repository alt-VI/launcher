//! Updater commands

use anyhow::Result;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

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
            date: update.date.clone().unwrap_or_default(),
            size: update.size.unwrap_or(0),
            mandatory: false, // Would need to parse from manifest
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
        // Download and install
        let mut downloaded = 0u64;
        let total = update.size.unwrap_or(0);
        
        let progress_handle = app.clone();
        update.download_and_install(
            |chunk_length, content_length| {
                downloaded += chunk_length as u64;
                let progress = if total > 0 {
                    (downloaded as f64 / total as f64 * 100.0) as u32
                } else {
                    0
                };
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