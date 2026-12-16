//! alt-VI Launcher - Unified launcher for GTA VI multiplayer
//!
//! Combines:
//! - VODKA: High-performance Xbox Series compatibility layer
//! - VI:MP: Multiplayer mod with Lua scripting, voice chat, server browser
//! - SixM: Online freeroam with character system (nametags)

use std::path::PathBuf;

use anyhow::Result;
use tauri::{
    Manager, Emitter,
};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_fs::FsExt;
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_shell::ShellExt;
use tauri_plugin_updater::UpdaterExt;

// Import command modules
mod commands;
mod game;
mod launcher;
mod mp;
mod settings;
mod updater;

// Import specific command functions to avoid ambiguity
use commands::game::{
    get_game_status, detect_game_installation, launch_game, prepare_game_profile,
    get_graphics_settings, set_graphics_settings, get_runtimes_status, install_runtime,
};
use commands::vimp::{
    get_vimp_servers, connect_vimp_server, disconnect_vimp, get_vimp_server_info, install_vimp_resource,
};
use commands::settings::{
    get_settings, save_settings, reset_settings, select_game_directory, select_vodka_directory,
};
use commands::updater::{
    check_updates, install_update, get_current_version,
};
use commands::utils::{
    open_external_url, show_in_folder, read_file, write_file,
    select_folder, select_file, get_app_data_dir, get_app_config_dir, get_app_cache_dir,
};

#[derive(Default)]
struct LauncherState {
    game_path: std::sync::Mutex<Option<PathBuf>>,
    vimp_config: std::sync::Mutex<Option<VimpConfig>>,
    settings: std::sync::Mutex<LauncherSettings>,
}

#[derive(serde::Serialize, serde::Deserialize, Default, Clone)]
struct VimpConfig {
    server_url: Option<String>,
    username: Option<String>,
    voice_enabled: bool,
}

#[derive(serde::Serialize, serde::Deserialize, Default, Clone)]
struct LauncherSettings {
    game_install_path: Option<String>,
    vodka_path: Option<String>,
    theme: String,
    language: String,
    auto_update: bool,
    start_minimized: bool,
    close_to_tray: bool,
    check_updates_on_start: bool,
}

fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .init();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(LauncherState::default())
        .invoke_handler(tauri::generate_handler![
            // Game commands
            get_game_status,
            detect_game_installation,
            launch_game,
            prepare_game_profile,
            get_graphics_settings,
            set_graphics_settings,
            get_runtimes_status,
            install_runtime,
            // VI:MP commands
            get_vimp_servers,
            connect_vimp_server,
            disconnect_vimp,
            get_vimp_server_info,
            install_vimp_resource,
            // Settings commands
            get_settings,
            save_settings,
            reset_settings,
            select_game_directory,
            select_vodka_directory,
            // Updater commands
            check_updates,
            install_update,
            get_current_version,
            // Utility commands
            open_external_url,
            show_in_folder,
            read_file,
            write_file,
            select_folder,
            select_file,
            get_app_data_dir,
            get_app_config_dir,
            get_app_cache_dir,
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = check_for_updates_background(handle).await {
                    tracing::warn!("Background update check failed: {}", e);
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

async fn check_for_updates_background(handle: tauri::AppHandle) -> Result<()> {
    let updater = handle.updater()?;
    if let Some(update) = updater.check().await? {
        tracing::info!("Update available: {}", update.version);
        // Create a serializable version of the update info
        let update_info = serde_json::json!({
            "version": update.version,
            "body": update.body,
            "date": update.date.map(|d| d.to_string()),
        });
        handle.emit("update-available", update_info).ok();
    }
    Ok(())
}