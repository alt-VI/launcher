//! Auto-updater integration with retry logic

use anyhow::Result;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
use tauri_plugin_updater::UpdaterExt;
use std::time::Duration;
use tokio::time::timeout;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateInfo {
    pub version: String,
    pub notes: String,
    pub date: String,
    pub size: u64,
    pub mandatory: bool,
}

const UPDATE_CHECK_TIMEOUT: Duration = Duration::from_secs(3);
const MAX_RETRIES: u32 = 2;

async fn check_with_timeout(app: &AppHandle) -> Result<Option<tauri_plugin_updater::Update>> {
    let updater = app.updater()?;
    timeout(UPDATE_CHECK_TIMEOUT, updater.check()).await
        .map_err(|_| anyhow::anyhow!("Update check timed out after 3s"))?
        .map_err(|e| anyhow::anyhow!("Update check failed: {}", e))
}

pub async fn check_for_updates(app: &AppHandle) -> Result<Option<UpdateInfo>> {
    let mut last_error = None;
    
    for attempt in 0..=MAX_RETRIES {
        match check_with_timeout(app).await {
            Ok(Some(update)) => {
                return Ok(Some(UpdateInfo {
                    version: update.version,
                    notes: update.body.unwrap_or_default(),
                    date: update.date.map(|d| d.to_string()).unwrap_or_default(),
                    size: 0,
                    mandatory: false,
                }));
            }
            Ok(None) => return Ok(None),
            Err(e) => {
                last_error = Some(e);
                if attempt < MAX_RETRIES {
                    log::warn!("Update check attempt {} failed, retrying in 1s: {}", attempt + 1, last_error.as_ref().unwrap());
                    tokio::time::sleep(Duration::from_secs(1)).await;
                }
            }
        }
    }
    
    // All retries failed - log error but don't block the app
    if let Some(e) = last_error {
        log::error!("Update check failed after {} retries: {}. Continuing without update check.", MAX_RETRIES + 1, e);
    }
    
    Ok(None)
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
        // Run update check with retry logic in background
        if let Ok(Some(_)) = check_for_updates(&handle).await {
            handle.emit("update-available", ()).ok();
        }
    });
    
    Ok(())
}