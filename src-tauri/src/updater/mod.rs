//! Auto-updater integration

use anyhow::Result;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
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
            date: update.date.map(|d| d.to_string()).unwrap_or_default(),
            size: 0,
            mandatory: false,
        })),
        None => Ok(None),
    }
}

pub async fn install_update(app: &AppHandle) -> Result<()> {
    let updater = app.updater()?;
    
    if let Some(update) = updater.check().await? {
        let app_handle = app.clone();
        let app_handle2 = app.clone();
        update.download_and_install(
            move |chunk_length, _content_length| {
                let progress = 0;
                app_handle.emit("update-progress", progress).ok();
            },
            move || {
                app_handle2.emit("update-installing", ()).ok();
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
        if let Ok(Some(_)) = check_for_updates(&handle).await {
            handle.emit("update-available", ()).ok();
        }
    });
    
    Ok(())
}