//! Updater commands

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_updater::UpdaterExt;
use std::time::Duration;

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
    _state: State<'_, LauncherState>,
) -> Result<Option<UpdateInfo>, String> {
    let updater = app.updater()
        .map_err(|e| format!("Updater not available: {}", e))?;

    match tokio::time::timeout(Duration::from_secs(5), updater.check()).await {
        Ok(Ok(Some(update))) => Ok(Some(UpdateInfo {
            version: update.version.clone(),
            notes: update.body.clone().unwrap_or_default(),
            date: update.date.map(|d| d.to_string()).unwrap_or_default(),
            size: 0,
            mandatory: false,
        })),
        Ok(Ok(None)) => Ok(None),
        Ok(Err(e)) => Err(format!("Update check failed: {}", e)),
        Err(_) => Err("Update check timed out".to_string()),
    }
}

#[tauri::command]
pub async fn install_update(
    app: AppHandle,
    _state: State<'_, LauncherState>,
) -> Result<(), String> {
    let updater = app.updater()
        .map_err(|e| format!("Updater not available: {}", e))?;

    let update = tokio::time::timeout(Duration::from_secs(5), updater.check())
        .await
        .map_err(|_| "Update check timed out".to_string())?
        .map_err(|e| format!("Update check failed: {}", e))?;

    if let Some(update) = update {
        let progress_handle = app.clone();
        let total = std::sync::Arc::new(std::sync::atomic::AtomicU64::new(0));
        let downloaded = std::sync::Arc::new(std::sync::atomic::AtomicU64::new(0));
        update.download_and_install(
            move |chunk_length, content_length| {
                if let Some(len) = content_length {
                    total.store(len, std::sync::atomic::Ordering::Relaxed);
                }
                let chunk = chunk_length as u64;
                let done = downloaded.fetch_add(chunk, std::sync::atomic::Ordering::Relaxed) + chunk;
                let total_len = total.load(std::sync::atomic::Ordering::Relaxed);
                let progress = if total_len > 0 {
                    ((done.min(total_len) * 100) / total_len).min(100) as u32
                } else {
                    0
                };
                progress_handle.emit("update-progress", progress).ok();
            },
            || {},
        ).await.map_err(|e| format!("Update installation failed: {}", e))?;

        app.emit("update-installed", ()).ok();
    }

    Ok(())
}

#[tauri::command]
pub async fn get_current_version() -> Result<String, String> {
    Ok(env!("CARGO_PKG_VERSION").to_string())
}
