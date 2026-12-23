//! alt-VI Launcher - Unified launcher for alt:VI multiplayer
//!
//! Combines:
//! - VODKA: High-performance Xbox Series compatibility layer
//! - VI:MP: Multiplayer mod with Lua scripting, voice chat, server browser
//! - SixM: Online freeroam with character system (nametags)

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::PathBuf;
use std::sync::Mutex;

use tauri::Manager;

// Import command modules
mod commands;
mod game;
mod launcher;
mod mp;
mod settings;
mod updater;

// Import specific command functions to avoid ambiguity
use commands::game::{
    get_game_status, detect_game_installation, detect_vodka_installation, launch_game,
    prepare_game_profile, get_graphics_settings, set_graphics_settings, get_runtimes_status,
    install_runtime, verify_vodka_installation, verify_installation, apply_graphics_preset,
    reset_graphics_settings, run_get_runtimes, prepare_shaders, get_shader_cache_status,
};
use commands::masterlist::{
    get_masterlist, refresh_masterlist, join_masterlist_server, get_runtime_layout,
};
use commands::vimp::{
    get_added_servers, add_server, update_server, remove_server, set_active_server,
    launch_multiplayer, connect_vimp_server, cancel_join_auth, disconnect_vimp,
    install_vimp_resource, search_vimp_resources, open_vimp_folder, open_resources_folder,
    ServerStore,
};
use commands::settings::{
    get_settings, save_settings, reset_settings, select_game_directory, get_system_resources,
};
use commands::updater::{check_updates, install_update, get_current_version};
use commands::utils::{
    open_external_url, show_in_folder, read_file, write_file, select_folder, select_file,
    get_app_data_dir, get_app_config_dir, get_app_cache_dir, open_config_folder,
    open_logs_folder, reset_all_data,
};
use commands::profiles::{get_profiles, create_profile, load_profile, delete_profile};
use commands::mods::{
    get_installed_mods, open_mods_folder, open_scripts_folder, create_new_lua_script,
    toggle_mod, remove_mod, edit_mod,
};
use commands::saves::{
    import_saves, create_save_backup, list_backups, restore_backup,
};
use commands::characters::{
    get_characters, save_character, delete_character, set_active_character,
};
use commands::clothing::{
    get_clothing_database, get_clothing_piece, get_clothing_piece_by_hash,
    list_clothing_pieces, list_clothing_categories, list_clothing_piece_types,
    validate_clothing_item, get_clothing_cache_status, prepare_clothing_outfit_cache,
};

#[derive(Default)]
pub struct LauncherState {
    pub game_path: Mutex<Option<PathBuf>>,
    pub vimp_config: Mutex<Option<VimpConfig>>,
    pub settings: Mutex<LauncherSettings>,
    pub active_profile: Mutex<Option<String>>,
    pub servers: Mutex<ServerStore>,
    pub join_control: mp::auth::JoinControlHandle,
}

#[derive(serde::Serialize, serde::Deserialize, Default, Clone)]
pub struct VimpConfig {
    pub server_url: Option<String>,
    pub username: Option<String>,
    pub voice_enabled: bool,
}

/// Launcher settings persisted to `%APPDATA%\alt-vi-launcher\settings.json`.
/// Must stay in sync with the TypeScript `LauncherSettings` interface.
#[derive(serde::Serialize, serde::Deserialize, Clone)]
#[serde(default)]
pub struct LauncherSettings {
    pub game_install_path: Option<String>,
    pub vodka_path: Option<String>,
    pub theme: String,
    pub language: String,
    pub auto_update: bool,
    pub start_minimized: bool,
    pub close_to_tray: bool,
    pub check_updates_on_start: bool,
    pub vimp_username: Option<String>,
    pub character_name: Option<String>,
    pub vimp_voice_enabled: bool,
    pub vimp_voice_ptt: bool,
    pub vimp_voice_ptt_key: Option<String>,
    pub vimp_voice_input_device: Option<String>,
    pub vimp_voice_output_device: Option<String>,
    pub release_channel: String,
    /// Whether the first-run setup wizard has been completed or skipped.
    /// Once true the wizard is never opened automatically again; it stays
    /// available from Settings.
    pub first_run_complete: bool,
    /// Resource profile used for shader preparation and local builds:
    /// `recommended` uses every detected CPU thread; `custom` uses the
    /// explicit values below.
    pub build_profile: String,
    /// Worker thread count for shader preparation (0 = automatic).
    pub build_worker_threads: u32,
    /// Parallel job count for local build scripts (0 = automatic all cores).
    pub build_parallel_jobs: u32,
    /// Memory budget in MiB for local build jobs (0 = automatic).
    pub build_memory_mb: u32,
    /// Legacy third-party multiplayer backends are blocked by default. Users
    /// may opt in from Settings; alt-VI servers are always allowed.
    pub allow_legacy_servers: bool,
    pub graphics: commands::game::GraphicsSettings,
}

impl Default for LauncherSettings {
    fn default() -> Self {
        Self {
            game_install_path: None,
            vodka_path: None,
            theme: "dark".to_string(),
            language: "en".to_string(),
            auto_update: true,
            start_minimized: false,
            close_to_tray: true,
            check_updates_on_start: true,
            vimp_username: None,
            character_name: None,
            vimp_voice_enabled: true,
            vimp_voice_ptt: true,
            vimp_voice_ptt_key: Some("V".to_string()),
            vimp_voice_input_device: None,
            vimp_voice_output_device: None,
            release_channel: "stable".to_string(),
            first_run_complete: false,
            build_profile: "recommended".to_string(),
            build_worker_threads: 0,
            build_parallel_jobs: 0,
            build_memory_mb: 0,
            allow_legacy_servers: false,
            graphics: commands::game::GraphicsSettings::default(),
        }
    }
}

fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .init();

    // Load persisted settings before the app starts so the UI sees them immediately.
    let initial_settings = commands::settings::load_settings_from_disk();
    let check_updates_on_start = initial_settings.check_updates_on_start;
    let initial_servers = commands::vimp::load_server_store();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(LauncherState {
            game_path: Mutex::new(None),
            vimp_config: Mutex::new(None),
            settings: Mutex::new(initial_settings),
            active_profile: Mutex::new(None),
            servers: Mutex::new(initial_servers),
            join_control: mp::auth::new_join_control(),
        })
        .invoke_handler(tauri::generate_handler![
            // Game commands
            get_game_status,
            detect_game_installation,
            detect_vodka_installation,
            launch_game,
            prepare_game_profile,
            get_graphics_settings,
            set_graphics_settings,
            get_runtimes_status,
            install_runtime,
            verify_vodka_installation,
            verify_installation,
            apply_graphics_preset,
            reset_graphics_settings,
            run_get_runtimes,
            prepare_shaders,
            get_shader_cache_status,
            // alt:VI masterlist commands (server browser)
            get_masterlist,
            refresh_masterlist,
            join_masterlist_server,
            get_runtime_layout,
            // VI:MP / multiplayer commands
            get_added_servers,
            add_server,
            update_server,
            remove_server,
            set_active_server,
            launch_multiplayer,
            connect_vimp_server,
            cancel_join_auth,
            disconnect_vimp,
            install_vimp_resource,
            search_vimp_resources,
            open_vimp_folder,
            open_resources_folder,
            // Settings commands
            get_settings,
            save_settings,
            reset_settings,
            select_game_directory,
            get_system_resources,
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
            open_config_folder,
            open_logs_folder,
            reset_all_data,
            // Profile commands
            get_profiles,
            create_profile,
            load_profile,
            delete_profile,
            // Save commands
            import_saves,
            create_save_backup,
            list_backups,
            restore_backup,
            // Character customization commands
            get_characters,
            save_character,
            delete_character,
            set_active_character,
            // Clothing database commands (read-only spec data)
            get_clothing_database,
            get_clothing_piece,
            get_clothing_piece_by_hash,
            list_clothing_pieces,
            list_clothing_categories,
            list_clothing_piece_types,
            validate_clothing_item,
            get_clothing_cache_status,
            prepare_clothing_outfit_cache,
            // Mod commands
            get_installed_mods,
            open_mods_folder,
            open_scripts_folder,
            create_new_lua_script,
            toggle_mod,
            remove_mod,
            edit_mod,
        ])
        .setup(move |app| {
            // Zero-config bootstrap: silently extract the embedded runtime
            // payload (VODKA, alt:VI connection mod, SixM, server, scripts) into
            // %LOCALAPPDATA%\alt-vi\runtime and record its layout.
            match commands::runtime::ensure_runtime_layout() {
                Ok(layout) => tracing::info!(
                    "Runtime ready at {} (extracted_now={})",
                    layout.root.display(),
                    layout.extracted_now
                ),
                Err(e) => tracing::error!("Failed to provision embedded runtime: {}", e),
            }

            // Auto-locate the game once and persist the path. The user is never
            // asked for VODKA, VI:MP or SixM folders - those are bundled.
            {
                let state = app.state::<LauncherState>();
                let mut settings = state.settings.lock().unwrap().clone();
                let current_valid = settings
                    .game_install_path
                    .as_deref()
                    .map(|p| commands::runtime::find_game_dir(Some(p)).is_some())
                    .unwrap_or(false);
                if !current_valid {
                    if let Some(found) = commands::runtime::find_game_dir(None) {
                        settings.game_install_path =
                            Some(found.to_string_lossy().to_string());
                        if let Err(e) = commands::settings::persist_settings(&settings) {
                            tracing::warn!("Failed to persist auto-detected game path: {}", e);
                        }
                        *state.settings.lock().unwrap() = settings;
                    }
                }
            }

            // The main window is created by Tauri (see tauri.conf.json).
            // Show and focus it explicitly so a stale/minimized state never hides the GUI.
            if let Some(window) = app.get_webview_window("main") {
                if let Ok(state) = app.state::<LauncherState>().settings.lock() {
                    if state.start_minimized {
                        let _ = window.minimize();
                    }
                }
                let _ = window.show();
                let _ = window.set_focus();
            } else {
                tracing::error!("Main window was not created by Tauri configuration");
            }

            // Optional background update check. It is completely non-blocking and
            // failure to reach the update server never prevents the GUI from opening.
            if check_updates_on_start {
                if let Err(e) = updater::setup_updater(&app.handle()) {
                    tracing::warn!("Failed to setup updater: {}", e);
                }
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
