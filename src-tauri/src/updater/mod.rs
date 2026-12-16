//! Auto-updater integration

use anyhow::Result;
use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use tauri_plugin_updater::UpdaterExt;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateInfo {
    pub version: String,
    pub notes: String,
    pub date: String,
    pub size: u64,
    pub mandatory: bool,
}

pub async fn check_for_updates(app: &AppHandle) -> Result<Option<UpdateInfo>> {
    let updater = app.updater()?;
    
    match updater.check().await? {
        Some(update) => Ok(Some(UpdateInfo {
            version: update.version,
            notes: update.body.unwrap_or_default(),
            date: update.date.unwrap_or_default(),
            size: update.size.unwrap_or(0),
            mandatory: false,
        })),
        None => Ok(None),
    }
}

pub async fn install_update(app: &AppHandle) -> Result<()> {
    let updater = app.updater()?;
    
    if let Some(update) = updater.check().await? {
        let mut downloaded = 0u64;
        let total = update.size.unwrap_or(0);
        
        let app_handle = app.clone();
        update.download_and_install(
            move |chunk_length, content_length| {
                downloaded += chunk_length as u64;
                let progress = if total > 0 {
                    (downloaded as f64 / total as f64 * 100.0) as u32
                } else {
                    0
                };
                app_handle.emit("update-progress", progress).ok();
            },
            || {
                // Install callback
                app_handle.emit("update-installing", ()).ok();
            },
        ).await?;
        
        app.emit("update-installed", ()).ok();
    }
    
    Ok(())
}

pub async fn get_current_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

pub fn setup_updater(app: &AppHandle) -> Result<()> {
    let handle = app.clone();
    tauri::async_runtime::spawn(async move {
        // Check for updates on startup
        if let Ok(Some(_)) = check_for_updates(&handle).await {
            // Update available, notify UI
            handle.emit("update-available", ()).ok();
        }
    });
    
    Ok(())
}