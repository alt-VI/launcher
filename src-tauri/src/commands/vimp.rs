//! VI:MP Multiplayer commands

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::time::Duration;

use anyhow::Result;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};
use tauri_plugin_opener::OpenerExt;

use crate::commands::runtime;
use crate::mp::vimp::resources_url;
use crate::LauncherState;

const HTTP_TIMEOUT: Duration = Duration::from_secs(8);

fn http_client() -> Result<Client, String> {
    Client::builder()
        .timeout(HTTP_TIMEOUT)
        .user_agent(format!("alt-VI-Launcher/{}", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|e| format!("Failed to create HTTP client: {}", e))
}

// ---------------------------------------------------------------------------
// User-added servers (local list, persisted to `%APPDATA%\alt-vi-launcher\servers.json`)
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct CustomServer {
    pub id: String,
    pub name: String,
    pub host: String,
    pub port: u16,
    pub password: Option<String>,
    pub gamemode: Option<String>,
    pub map: Option<String>,
    /// "vimp" (VI:MP) or "sixm" (SixM Online).
    pub backend: String,
    /// Online character name used on this server.
    pub character: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct ServerStore {
    pub servers: Vec<CustomServer>,
    pub active_server_id: Option<String>,
}

pub fn servers_file_path() -> PathBuf {
    crate::commands::settings::config_dir().join("servers.json")
}

pub fn load_server_store() -> ServerStore {
    let path = servers_file_path();
    match std::fs::read_to_string(&path) {
        Ok(content) => match serde_json::from_str::<ServerStore>(&content) {
            Ok(store) => store,
            Err(e) => {
                tracing::warn!("Failed to parse servers file {}: {}", path.display(), e);
                ServerStore::default()
            }
        },
        Err(_) => ServerStore::default(),
    }
}

pub fn persist_server_store(store: &ServerStore) -> Result<(), String> {
    let dir = crate::commands::settings::config_dir();
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed to create config directory: {}", e))?;
    let json = serde_json::to_string_pretty(store)
        .map_err(|e| format!("Failed to serialize servers: {}", e))?;
    std::fs::write(servers_file_path(), json)
        .map_err(|e| format!("Failed to write servers file: {}", e))?;
    Ok(())
}

fn new_server_id() -> String {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("srv-{:x}-{:x}", std::process::id(), nanos)
}

fn normalize_server(mut server: CustomServer) -> Result<CustomServer, String> {
    let mut host = server.host.trim().to_string();
    for prefix in ["http://", "https://", "vimp://", "sixm://"] {
        if let Some(stripped) = host.strip_prefix(prefix) {
            host = stripped.to_string();
            break;
        }
    }
    host = host.trim_end_matches('/').trim().to_string();

    // Accept "host:port" typed into the host field.
    if host.starts_with('[') {
        if let Some(end) = host.find(']') {
            let (h, rest) = host.split_at(end + 1);
            if let Some(port_part) = rest.strip_prefix(':') {
                if let Ok(p) = port_part.parse::<u16>() {
                    if p > 0 {
                        server.port = p;
                    }
                }
            }
            host = h.to_string();
        }
    } else if host.matches(':').count() == 1 {
        if let Some((h, p)) = host.split_once(':') {
            if let Ok(p) = p.parse::<u16>() {
                if p > 0 {
                    server.port = p;
                }
                host = h.to_string();
            } else if !p.is_empty() {
                return Err("Port must be a number between 1 and 65535".to_string());
            }
        }
    }

    if host.is_empty() {
        return Err("Server address is required (for example 127.0.0.1 or play.example.com)".to_string());
    }
    if host.chars().any(|c| c.is_whitespace() || c == '/' || c == '\\') {
        return Err("Server address contains invalid characters".to_string());
    }
    if server.port == 0 {
        return Err("Port must be between 1 and 65535".to_string());
    }

    let name = server.name.trim().to_string();
    let name = if name.is_empty() {
        format!("{}:{}", host, server.port)
    } else {
        name
    };
    if name.len() > 96 {
        return Err("Server name is too long (maximum 96 characters)".to_string());
    }

    let backend = crate::mp::masterlist::normalize_backend(&server.backend);
    if !matches!(backend.as_str(), "alt-vi" | "vimp" | "sixm") {
        return Err(format!("Unknown server type: {}", server.backend));
    }

    let clean_optional = |v: Option<String>| {
        v.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
    };

    server.name = name;
    server.host = host;
    server.backend = backend;
    server.password = clean_optional(server.password);
    server.gamemode = clean_optional(server.gamemode);
    server.map = clean_optional(server.map);
    server.character = clean_optional(server.character);
    Ok(server)
}

#[tauri::command]
pub async fn get_added_servers(state: State<'_, LauncherState>) -> Result<ServerStore, String> {
    Ok(state.servers.lock().unwrap().clone())
}

#[tauri::command]
pub async fn add_server(
    state: State<'_, LauncherState>,
    server: CustomServer,
) -> Result<ServerStore, String> {
    let server = normalize_server(server)?;
    let mut store = state.servers.lock().unwrap().clone();

    // Avoid duplicates with the same address and type: update the existing entry.
    if let Some(existing) = store.servers.iter_mut().find(|s| {
        s.host.eq_ignore_ascii_case(&server.host)
            && s.port == server.port
            && s.backend == server.backend
    }) {
        existing.name = server.name;
        existing.password = server.password;
        existing.gamemode = server.gamemode;
        existing.map = server.map;
        existing.character = server.character;
        let active_id = existing.id.clone();
        store.active_server_id = Some(active_id);
    } else {
        let mut server = server;
        server.id = new_server_id();
        let id = server.id.clone();
        store.servers.push(server);
        store.active_server_id = Some(id);
    }

    persist_server_store(&store)?;
    *state.servers.lock().unwrap() = store.clone();
    Ok(store)
}

#[tauri::command]
pub async fn update_server(
    state: State<'_, LauncherState>,
    server: CustomServer,
) -> Result<ServerStore, String> {
    if server.id.trim().is_empty() {
        return Err("Server id is required".to_string());
    }
    let id = server.id.clone();
    let normalized = normalize_server(server)?;
    let mut store = state.servers.lock().unwrap().clone();
    let index = store
        .servers
        .iter()
        .position(|s| s.id == id)
        .ok_or_else(|| "Server was not found".to_string())?;
    store.servers[index] = CustomServer { id, ..normalized };
    persist_server_store(&store)?;
    *state.servers.lock().unwrap() = store.clone();
    Ok(store)
}

#[tauri::command]
pub async fn remove_server(
    state: State<'_, LauncherState>,
    id: String,
) -> Result<ServerStore, String> {
    let mut store = state.servers.lock().unwrap().clone();
    let before = store.servers.len();
    store.servers.retain(|s| s.id != id);
    if store.servers.len() == before {
        return Err("Server was not found".to_string());
    }
    if store.active_server_id.as_deref() == Some(id.as_str()) {
        store.active_server_id = store.servers.first().map(|s| s.id.clone());
    }
    persist_server_store(&store)?;
    *state.servers.lock().unwrap() = store.clone();
    Ok(store)
}

#[tauri::command]
pub async fn set_active_server(
    state: State<'_, LauncherState>,
    id: Option<String>,
) -> Result<ServerStore, String> {
    let mut store = state.servers.lock().unwrap().clone();
    let id = id.filter(|s| !s.trim().is_empty());
    if let Some(ref wanted) = id {
        if !store.servers.iter().any(|s| &s.id == wanted) {
            return Err("Server was not found".to_string());
        }
    }
    store.active_server_id = id;
    persist_server_store(&store)?;
    *state.servers.lock().unwrap() = store.clone();
    Ok(store)
}

// ---------------------------------------------------------------------------
// Multiplayer launch (VODKA + bundled VI:MP/SixM, online character, custom server)
// ---------------------------------------------------------------------------

fn format_server_address(host: &str, port: u16) -> String {
    if host.contains(':') && !host.starts_with('[') {
        format!("[{}]:{}", host, port)
    } else {
        format!("{}:{}", host, port)
    }
}

/// Upsert `key=value` in `[section]` of a small INI document, preserving
/// comments and unrelated keys.
fn upsert_ini_value(content: &str, section: &str, key: &str, value: &str) -> String {
    let mut lines: Vec<String> = content.lines().map(|l| l.to_string()).collect();
    let section_header = format!("[{}]", section);
    let header_idx = lines
        .iter()
        .position(|l| l.trim().eq_ignore_ascii_case(&section_header));

    fn is_pair(line: &str) -> Option<(&str, &str)> {
        let t = line.trim();
        if t.is_empty() || t.starts_with(';') || t.starts_with('#') || t.starts_with('[') {
            return None;
        }
        let (k, v) = t.split_once('=')?;
        Some((k.trim(), v.trim()))
    }

    let new_line = format!("{}={}", key, value);
    match header_idx {
        Some(start) => {
            let end = (start + 1..lines.len())
                .find(|&i| {
                    let t = lines[i].trim();
                    t.starts_with('[') && t.ends_with(']')
                })
                .unwrap_or(lines.len());
            if let Some(idx) = (start + 1..end).find(|&i| {
                is_pair(&lines[i])
                    .map(|(k, _)| k.eq_ignore_ascii_case(key))
                    .unwrap_or(false)
            }) {
                lines[idx] = new_line;
            } else {
                let mut insert_at = end;
                while insert_at > start + 1 && lines[insert_at - 1].trim().is_empty() {
                    insert_at -= 1;
                }
                lines.insert(insert_at, new_line);
            }
        }
        None => {
            if lines.last().map(|l| !l.trim().is_empty()).unwrap_or(false) {
                lines.push(String::new());
            }
            lines.push(section_header);
            lines.push(new_line);
        }
    }
    let mut out = lines.join("\r\n");
    out.push_str("\r\n");
    out
}

fn copy_if_changed(src: &Path, dest: &Path) -> Result<(), String> {
    if let Some(parent) = dest.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create {}: {}", parent.display(), e))?;
    }
    // Skip the copy when the destination already matches (the game may be reading it).
    if let (Ok(a), Ok(b)) = (std::fs::metadata(src), std::fs::metadata(dest)) {
        if a.len() == b.len() {
            if let (Ok(sa), Ok(sb)) = (std::fs::read(src), std::fs::read(dest)) {
                if sa == sb {
                    return Ok(());
                }
            }
        }
    }
    std::fs::copy(src, dest).map_err(|e| {
        format!(
            "Failed to install {} to {}: {}",
            src.display(),
            dest.display(),
            e
        )
    })?;
    Ok(())
}

fn write_character_profile(
    username: &str,
    character: &str,
    server: &CustomServer,
    address: &str,
    outfit: &str,
    profile_id: Option<&str>,
) {
    let dir = crate::commands::settings::config_dir();
    let _ = std::fs::create_dir_all(&dir);
    let profile = serde_json::json!({
        "username": username,
        "character": character,
        "active_character_id": profile_id,
        "outfit": outfit,
        "server": {
            "id": server.id,
            "name": server.name,
            "host": server.host,
            "port": server.port,
            "address": address,
            "backend": server.backend,
        },
    });
    if let Ok(json) = serde_json::to_string_pretty(&profile) {
        let _ = std::fs::write(dir.join("character.json"), json);
    }
}

/// Copy the bundled VI:MP client files into VODKA's `mods` folder and point
/// `vimp.ini` at the selected server and online character.
fn deploy_vimp_client(
    vodka_dir: &Path,
    bundle: &runtime::VimpBundle,
    address: &str,
    username: &str,
    character: &str,
    outfit: &str,
    settings: &crate::LauncherSettings,
) -> Result<(), String> {
    let asi = bundle.asi.as_ref().ok_or_else(|| {
        "The built-in VI:MP client is not available in this launcher build.".to_string()
    })?;
    let mods = vodka_dir.join("mods");
    std::fs::create_dir_all(&mods)
        .map_err(|e| format!("Failed to create VODKA mods folder: {}", e))?;

    copy_if_changed(asi, &mods.join("vimp.asi"))?;
    if let Some(vicehook) = &bundle.vicehook {
        copy_if_changed(vicehook, &mods.join("ViceHook.dll"))?;
    }
    if let Some(loader) = &bundle.loader {
        copy_if_changed(loader, &vodka_dir.join("xinput1_4.dll"))?;
    }

    let ini_path = mods.join("vimp.ini");
    let mut ini = std::fs::read_to_string(&ini_path).unwrap_or_else(|_| {
        bundle
            .ini_example
            .as_ref()
            .and_then(|p| std::fs::read_to_string(p).ok())
            .unwrap_or_else(|| {
                "; VI:MP client settings generated by alt-VI Launcher\r\n[vimp]\r\n".to_string()
            })
    });

    let ptt_key = settings
        .vimp_voice_ptt_key
        .clone()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "V".to_string());
    let updates: Vec<(&str, String)> = vec![
        ("server", address.to_string()),
        ("name", username.to_string()),
        (
            "voice",
            if settings.vimp_voice_enabled { "1".to_string() } else { "0".to_string() },
        ),
        (
            "voice_mode",
            if settings.vimp_voice_ptt { "ptt".to_string() } else { "open".to_string() },
        ),
        ("voice_key", ptt_key),
        (
            "voice_input_device",
            settings.vimp_voice_input_device.clone().unwrap_or_default(),
        ),
        (
            "voice_output_device",
            settings.vimp_voice_output_device.clone().unwrap_or_default(),
        ),
        ("character_outfit", outfit.to_string()),
    ];
    for (key, value) in updates {
        ini = upsert_ini_value(&ini, "vimp", key, &value);
    }
    std::fs::write(&ini_path, &ini)
        .map_err(|e| format!("Failed to write {}: {}", ini_path.display(), e))?;

    // Online character identity for the session (also exposed to Lua resources).
    let character_path = mods.join("alt-vi-character.ini");
    let character_ini = format!(
        "[character]\r\nname={}\r\nusername={}\r\nserver={}\r\n",
        character, username, address
    );
    let _ = std::fs::write(&character_path, character_ini);

    // alt:VI connection mod branding: deploy the alt:VI NUI theme next to the
    // mod so the VI:MP in-game frontend is reskinned to alt:VI.
    let brand_dir = runtime::runtime_root().join("brand");
    let theme_dir = mods.join("alt-vi-theme");
    let _ = std::fs::create_dir_all(&theme_dir);
    for name in ["alt-vi-vimp.css", "alt-vi-vimp.js"] {
        let src = brand_dir.join(name);
        if src.is_file() {
            let _ = copy_if_changed(&src, &theme_dir.join(name));
        }
    }

    // Keep the runtime installer script beside vodka.exe so "Get Runtimes"
    // always works, even on a fresh machine.
    let script_src = runtime::runtime_root().join("scripts").join("get-runtimes.ps1");
    if script_src.is_file() {
        let script_dst = vodka_dir.join("scripts").join("get-runtimes.ps1");
        if let Some(parent) = script_dst.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let _ = copy_if_changed(&script_src, &script_dst);
    }

    Ok(())
}

#[tauri::command]
pub async fn launch_multiplayer(
    app: AppHandle,
    state: State<'_, LauncherState>,
    server_id: Option<String>,
    username: Option<String>,
    character: Option<String>,
    password: Option<String>,
) -> Result<(), String> {
    let server = {
        let store = state.servers.lock().unwrap();
        let wanted = server_id
            .clone()
            .filter(|s| !s.trim().is_empty())
            .or_else(|| store.active_server_id.clone());
        match wanted {
            Some(id) => store.servers.iter().find(|s| s.id == id).cloned(),
            None => store.servers.first().cloned(),
        }
    }
    .ok_or_else(|| "No server selected. Pick a server from the alt:VI masterlist first.".to_string())?;

    launch_with_server(app, state, server, username, character, password).await
}

/// Launch GTA VI through the bundled VODKA layer with the alt:VI connection mod
/// active and auto-connect to `server`. Used for both local and masterlist joins.
pub async fn launch_with_server(
    app: AppHandle,
    state: State<'_, LauncherState>,
    server: CustomServer,
    username: Option<String>,
    character: Option<String>,
    password: Option<String>,
) -> Result<(), String> {
    let settings = state.settings.lock().unwrap().clone();

    let backend = crate::mp::masterlist::normalize_backend(&server.backend);
    if crate::mp::masterlist::is_legacy_backend(&backend) && !settings.allow_legacy_servers {
        return Err(format!(
            "Connections to legacy {} servers are blocked by default. \
             Enable 'Allow legacy servers' in Settings to connect to {}.",
            if backend == "sixm" { "SixM" } else { "VI:MP" },
            server.name
        ));
    }

    let vodka_dir = runtime::resolve_vodka_dir(
        settings.vodka_path.as_deref(),
        settings.game_install_path.as_deref(),
    )
    .ok_or_else(|| "The built-in VODKA runtime was not found in this launcher build.".to_string())?;
    let vodka_exe = vodka_dir.join("vodka.exe");
    if !vodka_exe.is_file() {
        return Err(format!("vodka.exe not found in {}", vodka_dir.display()));
    }

    let game_path = settings
        .game_install_path
        .clone()
        .filter(|p| runtime::find_game_dir(Some(p)).is_some())
        .or_else(|| {
            runtime::find_game_dir(settings.game_install_path.as_deref())
                .map(|p| p.to_string_lossy().to_string())
        })
        .ok_or_else(|| {
            "GTA VI installation was not found. Use Auto-Detect or Browse in Settings.".to_string()
        })?;
    let game_exe = PathBuf::from(&game_path).join("game_scarlett_master.exe");
    if !game_exe.is_file() {
        return Err(format!(
            "Game executable game_scarlett_master.exe not found in {}",
            game_path
        ));
    }

    let display_name = username
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .or_else(|| settings.vimp_username.clone())
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "Player".to_string());
    let character_store = crate::commands::characters::load_store();
    let active_character = character_store.active();
    let outfit = crate::commands::characters::outfit_string(active_character);
    let character_name = character
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .or_else(|| server.character.clone())
        .or_else(|| active_character.map(|c| c.name.clone()))
        .or_else(|| settings.character_name.clone())
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| display_name.clone());
    let password = password
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .or_else(|| server.password.clone());

    let address = format_server_address(&server.host, server.port);
    write_character_profile(
        &display_name,
        &character_name,
        &server,
        &address,
        &outfit,
        active_character.map(|c| c.id.as_str()),
    );

    let vimp_bundle = runtime::resolve_vimp_bundle();
    if vimp_bundle.asi.is_some() {
        deploy_vimp_client(
            &vodka_dir,
            &vimp_bundle,
            &address,
            &display_name,
            &character_name,
            &outfit,
            &settings,
        )?;
    }

    // Same profile/data isolation as singleplayer.
    let active_profile = state.active_profile.lock().unwrap().clone();
    let (data_dir, cache_dir) = match active_profile {
        Some(profile) => {
            let profile_dir = dirs::data_local_dir()
                .unwrap_or_default()
                .join("alt-vi")
                .join("profiles")
                .join(profile);
            (profile_dir.join("data"), profile_dir.join("cache"))
        }
        None => (
            dirs::data_local_dir()
                .unwrap_or_default()
                .join("alt-vi")
                .join("data"),
            dirs::cache_dir()
                .unwrap_or_default()
                .join("alt-vi")
                .join("cache"),
        ),
    };
    let _ = std::fs::create_dir_all(&data_dir);
    let _ = std::fs::create_dir_all(&cache_dir);

    let mut cmd = if let Some(vimp_exe) = vimp_bundle.exe.as_ref() {
        // Bundled VI:MP CLI installs the client for the session and starts VODKA.
        let mut cmd = tokio::process::Command::new(vimp_exe);
        cmd.arg("play")
            .arg(&address)
            .arg("--larp")
            .arg(&vodka_dir)
            .arg("--game")
            .arg(&game_exe)
            .arg("--name")
            .arg(&display_name)
            .arg("--freeroam");
        if let Some(pwd) = &password {
            cmd.arg("--password").arg(pwd);
        }
        cmd
    } else {
        let mut cmd = tokio::process::Command::new(&vodka_exe);
        cmd.arg("run")
            .arg(&game_exe)
            .arg("--execute")
            .arg("--")
            .arg("-skipToIIS");
        cmd
    };

    cmd.env("LARP_DATA_DIR", &data_dir)
        .env("LARP_CACHE_DIR", &cache_dir)
        .env("VIMP_SERVER", &address)
        .env("VIMP_NAME", &display_name)
        .env("VIMP_FREEROAM", "1")
        .env("VIMP_CHARACTER", &character_name)
        .env("SIXM_SERVER", &address)
        .env("SIXM_USERNAME", &display_name)
        .env("SIXM_CHARACTER", &character_name)
        .env("ALT_VI_ONLINE_CHARACTER", &character_name);
    if let Some(pwd) = &password {
        cmd.env("VIMP_PASSWORD", pwd);
    }

    {
        let mut vimp_config = state.vimp_config.lock().unwrap();
        *vimp_config = Some(crate::VimpConfig {
            server_url: Some(address.clone()),
            username: Some(display_name.clone()),
            voice_enabled: settings.vimp_voice_enabled,
        });
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to launch multiplayer: {}", e))?;

    crate::launcher::events::emit_game_launched(&app);
    crate::launcher::events::emit_vimp_connected(&app, address.clone());

    let app_handle = app.clone();
    tokio::spawn(async move {
        let code = match child.wait().await {
            Ok(status) => status.code().unwrap_or(-1),
            Err(_) => -1,
        };
        crate::launcher::events::emit_vimp_disconnected(&app_handle);
        crate::launcher::events::emit_game_exited(&app_handle, code);
    });

    Ok(())
}

/// Legacy entry point kept for callers that pass a server id from the local
/// added-server list. Uses the same launcher as `launch_multiplayer`.
#[tauri::command]
pub async fn connect_vimp_server(
    app: AppHandle,
    state: State<'_, LauncherState>,
    server_id: String,
    username: String,
    password: Option<String>,
    character: Option<String>,
) -> Result<(), String> {
    launch_multiplayer(
        app,
        state,
        Some(server_id),
        Some(username),
        character,
        password,
    )
    .await
}

#[tauri::command]
pub async fn disconnect_vimp(state: State<'_, LauncherState>) -> Result<(), String> {
    let mut vimp_config = state.vimp_config.lock().unwrap();
    if let Some(config) = vimp_config.as_mut() {
        config.server_url = None;
    }
    Ok(())
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct VimpResource {
    pub name: String,
    pub version: String,
    pub author: String,
    pub description: String,
    pub download_url: String,
}

#[tauri::command]
pub async fn search_vimp_resources(
    _state: State<'_, LauncherState>,
    query: String,
) -> Result<Vec<VimpResource>, String> {
    let client = http_client()?;
    let url = format!(
        "{}/api/resources/search?q={}",
        resources_url(),
        urlencoding::encode(&query)
    );
    let response = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Failed to search resources: {}", e))?;
    if !response.status().is_success() {
        return Err(format!("Resources API returned error: {}", response.status()));
    }
    let value: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse resources: {}", e))?;
    let list = if let Some(arr) = value.as_array() {
        arr.clone()
    } else if let Some(arr) = value.get("resources").and_then(|v| v.as_array()) {
        arr.clone()
    } else if let Some(arr) = value.get("data").and_then(|v| v.as_array()) {
        arr.clone()
    } else {
        Vec::new()
    };
    let resources: Vec<VimpResource> = list
        .into_iter()
        .filter_map(|v| serde_json::from_value::<VimpResource>(v).ok())
        .collect();
    Ok(resources)
}

#[tauri::command]
pub async fn install_vimp_resource(
    _app: AppHandle,
    state: State<'_, LauncherState>,
    resource_name: String,
) -> Result<(), String> {
    if resource_name.is_empty()
        || resource_name.len() > 128
        || !resource_name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.')
        || resource_name.contains("..")
    {
        return Err("Invalid resource name".to_string());
    }

    let settings = state.settings.lock().unwrap().clone();
    let game_path = settings.game_install_path.ok_or("Game not configured")?;

    let client = http_client()?;
    let url = format!(
        "{}/api/resources/{}/download",
        resources_url(),
        urlencoding::encode(&resource_name)
    );

    let response = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Failed to download resource: {}", e))?;

    if !response.status().is_success() {
        return Err(format!("Resource not found: {}", response.status()));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Failed to read resource data: {}", e))?;

    let resources_dir = PathBuf::from(&game_path).join("resources");
    std::fs::create_dir_all(&resources_dir)
        .map_err(|e| format!("Failed to create resources directory: {}", e))?;

    let resource_path = resources_dir.join(format!("{}.zip", resource_name));
    tokio::fs::write(&resource_path, bytes)
        .await
        .map_err(|e| format!("Failed to save resource: {}", e))?;

    let dest = resources_dir.join(&resource_name);
    extract_zip(&resource_path, &dest)
        .await
        .map_err(|e| format!("Failed to extract resource: {}", e))?;

    tokio::fs::remove_file(&resource_path).await.ok();

    Ok(())
}

#[tauri::command]
pub async fn open_vimp_folder(app: AppHandle) -> Result<(), String> {
    let dir = dirs::data_local_dir()
        .unwrap_or_default()
        .join("alt-vi")
        .join("vimp");
    std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create VI:MP folder: {}", e))?;
    app.opener()
        .open_path(dir.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| format!("Failed to open VI:MP folder: {}", e))?;
    Ok(())
}

#[tauri::command]
pub async fn open_resources_folder(
    app: AppHandle,
    state: State<'_, LauncherState>,
) -> Result<(), String> {
    let settings = state.settings.lock().unwrap().clone();
    let dir = settings
        .game_install_path
        .map(|p| PathBuf::from(p).join("resources"))
        .unwrap_or_else(|| {
            dirs::data_local_dir()
                .unwrap_or_default()
                .join("alt-vi")
                .join("resources")
        });
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed to create resources folder: {}", e))?;
    app.opener()
        .open_path(dir.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| format!("Failed to open resources folder: {}", e))?;
    Ok(())
}

fn server_dir() -> PathBuf {
    dirs::data_local_dir()
        .unwrap_or_default()
        .join("alt-vi")
        .join("server")
}

fn write_server_cfg(
    name: &str,
    port: u16,
    max_players: u32,
    gamemode: &str,
    password: Option<&str>,
) -> Result<PathBuf, String> {
    if name.trim().is_empty() {
        return Err("Server name is required".to_string());
    }
    if port == 0 {
        return Err("Port must be between 1 and 65535".to_string());
    }
    if max_players == 0 || max_players > 1024 {
        return Err("Max players must be between 1 and 1024".to_string());
    }
    let dir = server_dir();
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed to create server folder: {}", e))?;

    let sanitized_name = name.replace(['\r', '\n', '"'], "");
    let sanitized_gamemode = gamemode.replace(['\r', '\n', '"'], "");
    let password_line = match password.filter(|p| !p.is_empty()) {
        Some(p) => format!("set sv_password \"{}\"\n", p.replace(['\r', '\n', '"'], "")),
        None => String::new(),
    };
    let cfg = format!(
        "# VI:MP server.cfg - generated by alt-VI Launcher\n\
endpoint_add_udp \"0.0.0.0:{port}\"\n\
endpoint_add_tcp \"0.0.0.0:{port}\"\n\
set sv_hostname \"{name}\"\n\
set sv_maxclients {max}\n\
{password_line}\
sets gametype \"{gamemode}\"\n\
set sv_master 0\n",
        port = port,
        name = sanitized_name,
        max = max_players,
        password_line = password_line,
        gamemode = sanitized_gamemode,
    );
    let cfg_path = dir.join("server.cfg");
    std::fs::write(&cfg_path, cfg)
        .map_err(|e| format!("Failed to write server.cfg: {}", e))?;
    Ok(cfg_path)
}

#[tauri::command]
pub async fn create_vimp_server_config(
    _state: State<'_, LauncherState>,
    name: String,
    port: u16,
    max_players: u32,
    gamemode: String,
    password: Option<String>,
) -> Result<String, String> {
    let path = write_server_cfg(&name, port, max_players, &gamemode, password.as_deref())?;
    Ok(path.to_string_lossy().to_string())
}

fn find_vimp_server_exe() -> Option<PathBuf> {
    let mut candidates = Vec::new();
    if let Ok(env_path) = std::env::var("VIMP_SERVER_PATH") {
        if !env_path.trim().is_empty() {
            candidates.push(PathBuf::from(env_path));
        }
    }
    if let Some(found) = runtime::bundled_executable(&["vimp-server.exe", "vimp-server"]) {
        candidates.push(found);
    }
    // Self-extracted runtime server directory (alt-vi-server.exe) comes next.
    for name in ["alt-vi-server.exe", "vimp-server.exe"] {
        candidates.push(runtime::runtime_root().join("server").join(name));
    }
    candidates.push(server_dir().join("vimp-server.exe"));
    // Workspace build output (when running from source).
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd.join("target").join("release").join("vimp-server.exe"));
        candidates.push(cwd.join("target").join("debug").join("vimp-server.exe"));
    }
    candidates.into_iter().find(|p| p.is_file())
}

#[tauri::command]
pub async fn start_vimp_server(
    _state: State<'_, LauncherState>,
    name: String,
    port: u16,
    max_players: u32,
    gamemode: String,
    password: Option<String>,
) -> Result<String, String> {
    let cfg_path = write_server_cfg(&name, port, max_players, &gamemode, password.as_deref())?;
    let exe = find_vimp_server_exe().ok_or_else(|| {
        "The built-in VI:MP server runtime is not available in this launcher build.".to_string()
    })?;

    let resources_dir = server_dir().join("resources");
    let mut args = vec![
        "--cfg".to_string(),
        cfg_path.to_string_lossy().to_string(),
        "--bind".to_string(),
        format!("0.0.0.0:{}", port),
        "--name".to_string(),
        name,
        "--max".to_string(),
        max_players.to_string(),
    ];
    if let Some(pwd) = password.filter(|p| !p.is_empty()) {
        args.push("--password".to_string());
        args.push(pwd);
    }
    if resources_dir.is_dir() {
        args.push("--resources".to_string());
        args.push(resources_dir.to_string_lossy().to_string());
    }

    let mut cmd = tokio::process::Command::new(&exe);
    cmd.args(&args)
        .current_dir(server_dir())
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to start vimp-server: {}", e))?;
    let pid = child.id().unwrap_or(0);
    tokio::spawn(async move {
        let _ = child.wait().await;
    });

    Ok(format!("vimp-server started on 0.0.0.0:{} (pid {})", port, pid))
}

async fn extract_zip(zip_path: &PathBuf, dest: &PathBuf) -> Result<()> {
    let file = std::fs::File::open(zip_path)?;
    let mut archive = zip::ZipArchive::new(file)?;
    std::fs::create_dir_all(dest)?;

    for i in 0..archive.len() {
        let mut file = archive.by_index(i)?;
        let Some(rel) = file.enclosed_name() else {
            continue;
        };
        let outpath = dest.join(rel);

        if file.name().ends_with('/') {
            std::fs::create_dir_all(&outpath)?;
        } else {
            if let Some(parent) = outpath.parent() {
                std::fs::create_dir_all(parent)?;
            }
            let mut outfile = std::fs::File::create(&outpath)?;
            std::io::copy(&mut file, &mut outfile)?;
        }
    }

    Ok(())
}

// Quiet unused import warning for HashMap when only used by serde structs above.
#[allow(dead_code)]
fn _keep_hashmap_import(_: HashMap<String, String>) {}
