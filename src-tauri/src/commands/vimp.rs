//! VI:MP Multiplayer commands

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;

use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};
use reqwest::Client;

use crate::LauncherState;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct VimpServer {
    pub id: String,
    pub name: String,
    pub host: String,
    pub port: u16,
    pub players: u32,
    pub max_players: u32,
    pub gamemode: String,
    pub map: String,
    pub ping: u32,
    pub version: String,
    pub passworded: bool,
    pub language: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct VimpServerInfo {
    pub server: VimpServer,
    pub players: Vec<VimpPlayer>,
    pub rules: HashMap<String, String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct VimpPlayer {
    pub id: u32,
    pub name: String,
    pub score: i32,
    pub ping: u32,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct VimpResource {
    pub name: String,
    pub version: String,
    pub author: String,
    pub description: String,
    pub download_url: String,
}

#[tauri::command]
pub async fn get_vimp_servers(
    state: State<'_, LauncherState>,
    filter: Option<String>,
) -> Result<Vec<VimpServer>, String> {
    // Fetch from masterlist.vimp.app
    let client = Client::new();
    let url = "https://masterlist.vimp.app/api/servers";
    
    let response = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch server list: {}", e))?;
    
    if !response.status().is_success() {
        return Err(format!("Masterlist returned error: {}", response.status()));
    }
    
    let servers: Vec<VimpServer> = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse server list: {}", e))?;
    
    // Apply filter if provided
    let filtered = if let Some(f) = filter {
        servers.into_iter()
            .filter(|s| s.name.to_lowercase().contains(&f.to_lowercase()) 
                || s.gamemode.to_lowercase().contains(&f.to_lowercase()))
            .collect()
    } else {
        servers
    };
    
    Ok(filtered)
}

#[tauri::command]
pub async fn connect_vimp_server(
    app: AppHandle,
    state: State<'_, LauncherState>,
    server_id: String,
    username: String,
    password: Option<String>,
) -> Result<(), String> {
    let settings = state.settings.lock().unwrap().clone();
    let game_path = settings.game_install_path.ok_or("Game not configured")?;
    let vodka_path = settings.vodka_path.ok_or("VODKA not configured")?;
    
    // Fetch server details
    let client = Client::new();
    let url = format!("https://masterlist.vimp.app/api/servers/{}", server_id);
    
    let response = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch server info: {}", e))?;
    
    let server: VimpServer = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse server info: {}", e))?;
    
    // Save VI:MP config
    let mut vimp_config = state.vimp_config.lock().unwrap();
    *vimp_config = Some(crate::VimpConfig {
        server_url: Some(format!("{}:{}", server.host, server.port)),
        username: Some(username.clone()),
        voice_enabled: true,
    });
    
    // Launch game with VI:MP connection parameters
    let vodka_exe = PathBuf::from(&vodka_path).join("vodka.exe");
    let game_exe = PathBuf::from(&game_path).join("game_scarlett_master.exe");
    
    let connect_args = format!("+connect {} +name {}", server.host, username);
    if let Some(pwd) = password {
        connect_args.push_str(&format!(" +password {}", pwd));
    }
    
    let mut cmd = tokio::process::Command::new(&vodka_exe);
    cmd.arg("run")
        .arg(&game_exe)
        .arg("--execute")
        .arg("--")
        .arg(&connect_args)
        .env("LARP_DATA_DIR", dirs::data_local_dir().unwrap_or_default().join("alt-vi").join("data"))
        .env("LARP_CACHE_DIR", dirs::cache_dir().unwrap_or_default().join("alt-vi").join("cache"));
    
    cmd.spawn()
        .map_err(|e| format!("Failed to launch game: {}", e))?;
    
    Ok(())
}

#[tauri::command]
pub async fn disconnect_vimp(
    state: State<'_, LauncherState>,
) -> Result<(), String> {
    // Send disconnect command to game process
    // This would typically be done via IPC or by closing the game
    let mut vimp_config = state.vimp_config.lock().unwrap();
    vimp_config.server_url = None;
    Ok(())
}

#[tauri::command]
pub async fn get_vimp_server_info(
    state: State<'_, LauncherState>,
    server_id: String,
) -> Result<VimpServerInfo, String> {
    let client = Client::new();
    let url = format!("https://masterlist.vimp.app/api/servers/{}/info", server_id);
    
    let response = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch server info: {}", e))?;
    
    let info: VimpServerInfo = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse server info: {}", e))?;
    
    Ok(info)
}

#[tauri::command]
pub async fn install_vimp_resource(
    app: AppHandle,
    state: State<'_, LauncherState>,
    resource_name: String,
) -> Result<(), String> {
    let settings = state.settings.lock().unwrap().clone();
    let game_path = settings.game_install_path.ok_or("Game not configured")?;
    
    // Download from resources.vimp.app
    let client = Client::new();
    let url = format!("https://resources.vimp.app/api/resources/{}/download", resource_name);
    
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
    
    // Save to resources folder
    let resources_dir = PathBuf::from(&game_path).join("resources");
    std::fs::create_dir_all(&resources_dir)
        .map_err(|e| format!("Failed to create resources directory: {}", e))?;
    
    let resource_path = resources_dir.join(format!("{}.zip", resource_name));
    tokio::fs::write(&resource_path, bytes)
        .await
        .map_err(|e| format!("Failed to save resource: {}", e))?;
    
    // Extract zip
    extract_zip(&resource_path, &resources_dir.join(&resource_name))
        .await
        .map_err(|e| format!("Failed to extract resource: {}", e))?;
    
    // Remove zip
    tokio::fs::remove_file(&resource_path).await.ok();
    
    Ok(())
}

async fn extract_zip(zip_path: &PathBuf, dest: &PathBuf) -> Result<()> {
    let file = std::fs::File::open(zip_path)?;
    let mut archive = zip::ZipArchive::new(file)?;
    
    for i in 0..archive.len() {
        let mut file = archive.by_index(i)?;
        let outpath = dest.join(file.name());
        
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