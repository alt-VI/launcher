//! Game detection logic

use std::path::{Path, PathBuf};
use anyhow::Result;

#[derive(Debug, Clone)]
pub struct GameInstallation {
    pub path: PathBuf,
    pub version: String,
    pub build: String,
    pub source: GameSource,
}

#[derive(Debug, Clone, PartialEq)]
pub enum GameSource {
    WindowsStore,
    Steam,
    EpicGames,
    Custom,
}

pub async fn detect_game_installations() -> Result<Vec<GameInstallation>> {
    let mut installations = Vec::new();
    
    // Windows Store / Xbox Game Pass
    if let Some(packages) = find_windows_store_packages().await {
        for package in packages {
            if let Some(install) = validate_game_installation(&package, GameSource::WindowsStore).await {
                installations.push(install);
            }
        }
    }
    
    // Steam
    if let Some(steam_path) = find_steam_installation().await {
        if let Some(install) = validate_game_installation(&steam_path, GameSource::Steam).await {
            installations.push(install);
        }
    }
    
    // Custom paths from known locations
    for path in find_custom_paths().await {
        if let Some(install) = validate_game_installation(&path, GameSource::Custom).await {
            installations.push(install);
        }
    }
    
    Ok(installations)
}

async fn find_windows_store_packages() -> Option<Vec<PathBuf>> {
    let local_app_data = dirs::data_local_dir()?;
    let packages_dir = local_app_data.join("Packages");
    
    if !packages_dir.exists() {
        return None;
    }
    
    let mut packages = Vec::new();
    let entries = std::fs::read_dir(&packages_dir).ok()?;
    
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if name.contains("RockstarGames") && name.contains("GTAVI") {
            let system_app_data = entry.path().join("SystemAppData").join("wgs");
            if system_app_data.exists() {
                packages.push(system_app_data);
            }
        }
    }
    
    if packages.is_empty() { None } else { Some(packages) }
}

async fn find_steam_installation() -> Option<PathBuf> {
    let steam_path = dirs::data_dir()?.join("Steam").join("steamapps").join("common").join("Grand Theft Auto VI");
    if steam_path.exists() {
        Some(steam_path)
    } else {
        None
    }
}

async fn find_custom_paths() -> Vec<PathBuf> {
    let mut paths = Vec::new();
    
    // VODKA default data directory
    if let Some(local_app_data) = dirs::data_local_dir() {
        paths.push(local_app_data.join("larp").join("data"));
    }
    
    // Custom user paths could be added here
    
    paths
}

async fn validate_game_installation(path: &Path, source: GameSource) -> Option<GameInstallation> {
    let exe = path.join("game_scarlett_master.exe");
    if !exe.exists() {
        return None;
    }
    
    // Try to read version from metadata
    let version = read_game_version(path).await.unwrap_or_else(|| "Unknown".to_string());
    let build = read_game_build(path).await.unwrap_or_else(|| "Unknown".to_string());
    
    Some(GameInstallation {
        path: path.to_path_buf(),
        version,
        build,
        source,
    })
}

async fn read_game_version(path: &Path) -> Option<String> {
    // Check MicrosoftGame.config
    let config = path.join("MicrosoftGame.config");
    if config.exists() {
        if let Ok(content) = tokio::fs::read_to_string(&config).await {
            if let Some(start) = content.find("<Version>") {
                let start = start + 9;
                if let Some(end) = content[start..].find("</Version>") {
                    return Some(content[start..start+end].to_string());
                }
            }
        }
    }
    
    // Check AppxManifest.xml
    let manifest = path.join("AppxManifest.xml");
    if manifest.exists() {
        if let Ok(content) = tokio::fs::read_to_string(&manifest).await {
            if let Some(start) = content.find("Version=\"") {
                let start = start + 9;
                if let Some(end) = content[start..].find("\"") {
                    return Some(content[start..start+end].to_string());
                }
            }
        }
    }
    
    None
}

async fn read_game_build(path: &Path) -> Option<String> {
    // Known supported builds
    // Could parse from executable version info
    Some("1.0.2.1".to_string())
}