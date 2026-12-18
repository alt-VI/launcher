//! Utility commands

use std::path::PathBuf;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

#[tauri::command]
pub async fn open_external_url(app: AppHandle, url: String) -> Result<(), String> {
    let trimmed = url.trim();
    let lower = trimmed.to_ascii_lowercase();
    if !lower.starts_with("http://") && !lower.starts_with("https://") {
        return Err("Only http and https URLs can be opened".to_string());
    }
    app.opener()
        .open_url(trimmed, None::<&str>)
        .map_err(|e| format!("Failed to open URL: {}", e))?;
    Ok(())
}

#[tauri::command]
pub async fn show_in_folder(app: AppHandle, path: String) -> Result<(), String> {
    let path_buf = PathBuf::from(&path);
    if !path_buf.exists() {
        return Err("Path does not exist".to_string());
    }

    if let Some(parent) = path_buf.parent() {
        let parent_str = parent.to_string_lossy().to_string();
        app.opener()
            .open_path(parent_str, None::<&str>)
            .map_err(|e| format!("Failed to open folder: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
pub async fn read_file(_app: AppHandle, path: String) -> Result<String, String> {
    let path_buf = PathBuf::from(&path);
    if !path_buf.exists() {
        return Err("File does not exist".to_string());
    }

    let content = std::fs::read_to_string(&path_buf)
        .map_err(|e| format!("Failed to read file: {}", e))?;

    Ok(content)
}

#[tauri::command]
pub async fn write_file(_app: AppHandle, path: String, content: String) -> Result<(), String> {
    let path_buf = PathBuf::from(&path);

    if let Some(parent) = path_buf.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create directory: {}", e))?;
    }

    std::fs::write(&path_buf, content)
        .map_err(|e| format!("Failed to write file: {}", e))?;

    Ok(())
}

#[tauri::command]
pub async fn select_folder(app: AppHandle, title: String) -> Result<Option<String>, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .set_title(&title)
        .pick_folder(move |result| {
            let _ = tx.send(result.map(|p| p.to_string()));
        });

    Ok(rx.await.unwrap_or(None))
}

#[tauri::command]
pub async fn select_file(
    app: AppHandle,
    title: String,
    filters: Vec<(String, Vec<String>)>,
) -> Result<Option<String>, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    let mut dialog = app.dialog().file().set_title(&title);

    for (name, extensions) in filters {
        let ext_refs: Vec<&str> = extensions.iter().map(|s| s.as_str()).collect();
        dialog = dialog.add_filter(&name, &ext_refs);
    }

    dialog.pick_file(move |result| {
        let _ = tx.send(result.map(|p| p.to_string()));
    });

    Ok(rx.await.unwrap_or(None))
}

#[tauri::command]
pub async fn get_app_data_dir(app: AppHandle) -> Result<String, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;

    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn get_app_config_dir(app: AppHandle) -> Result<String, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Failed to get app config dir: {}", e))?;

    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn get_app_cache_dir(app: AppHandle) -> Result<String, String> {
    let dir = app
        .path()
        .app_cache_dir()
        .map_err(|e| format!("Failed to get app cache dir: {}", e))?;

    Ok(dir.to_string_lossy().to_string())
}

fn open_dir(app: &AppHandle, dir: &PathBuf) -> Result<(), String> {
    std::fs::create_dir_all(dir).map_err(|e| format!("Failed to create directory: {}", e))?;
    app.opener()
        .open_path(dir.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| format!("Failed to open folder: {}", e))?;
    Ok(())
}

#[tauri::command]
pub async fn open_config_folder(app: AppHandle) -> Result<(), String> {
    let dir = crate::commands::settings::config_dir();
    open_dir(&app, &dir)
}

#[tauri::command]
pub async fn open_logs_folder(app: AppHandle) -> Result<(), String> {
    let dir = dirs::data_local_dir()
        .unwrap_or_default()
        .join("alt-vi")
        .join("logs");
    open_dir(&app, &dir)
}

#[tauri::command]
pub async fn reset_all_data(app: AppHandle, state: tauri::State<'_, crate::LauncherState>) -> Result<(), String> {
    // Reset in-memory settings first
    {
        let mut settings = state.settings.lock().unwrap();
        *settings = crate::LauncherSettings::default();
    }

    let config_dir = crate::commands::settings::config_dir();
    if config_dir.exists() {
        std::fs::remove_dir_all(&config_dir)
            .map_err(|e| format!("Failed to remove config directory: {}", e))?;
    }

    if let Some(local) = dirs::data_local_dir() {
        let data_dir = local.join("alt-vi");
        if data_dir.exists() {
            std::fs::remove_dir_all(&data_dir)
                .map_err(|e| format!("Failed to remove launcher data: {}", e))?;
        }
    }

    let _ = app;
    Ok(())
}
