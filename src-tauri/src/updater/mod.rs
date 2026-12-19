//! Auto-updater integration with fast fail retry logic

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

/// Total timeout for update check (fail fast - 1.5s max total)
const UPDATE_CHECK_TIMEOUT: Duration = Duration::from_millis(1500);
/// Single attempt timeout
const ATTEMPT_TIMEOUT: Duration = Duration::from_millis(800);
/// Single attempt - no noisy retry when the update server is unreachable.
const MAX_RETRIES: u32 = 0;

async fn check_with_timeout(app: &AppHandle) -> Result<Option<tauri_plugin_updater::Update>> {
    let updater = app.updater()?;
    timeout(ATTEMPT_TIMEOUT, updater.check()).await
        .map_err(|_| anyhow::anyhow!("Update check timed out after {}ms", ATTEMPT_TIMEOUT.as_millis()))?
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
                    log::warn!("Update check attempt {} failed: {}", attempt + 1, last_error.as_ref().unwrap());
                    // Small delay before retry
                    tokio::time::sleep(Duration::from_millis(200)).await;
                }
            }
        }
    }
    
    // All retries failed - log but don't block
    if let Some(e) = last_error {
        log::debug!("Update check failed (offline?): {}. Skipping.", e);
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
    // Fire and forget - completely non-blocking
    tauri::async_runtime::spawn(async move {
        // Use a short overall timeout wrapper
        let check_future = check_for_updates(&handle);
        let timeout_future = tokio::time::sleep(UPDATE_CHECK_TIMEOUT);
        
        tokio::select! {
            result = check_future => {
                if let Ok(Some(info)) = result {
                    handle.emit("update-available", info).ok();
                }
            }
            _ = timeout_future => {
                log::debug!("Update check timed out after {}ms, skipping", UPDATE_CHECK_TIMEOUT.as_millis());
            }
        }
    });
    
    Ok(())
}