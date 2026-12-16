//! Game profile management

use std::path::PathBuf;
use anyhow::Result;
use chrono;
use serde::{Deserialize, Serialize};
use tokio::fs;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameProfile {
    pub name: String,
    pub path: PathBuf,
    pub created: chrono::DateTime<chrono::Utc>,
    pub last_used: Option<chrono::DateTime<chrono::Utc>>,
    pub settings: ProfileSettings,
    pub mods: Vec<String>,
    pub resources: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ProfileSettings {
    pub graphics: Option<crate::commands::game::GraphicsSettings>,
    pub vimp_server: Option<String>,
    pub vimp_username: Option<String>,
    pub voice_enabled: bool,
}

pub async fn get_profiles_dir() -> Result<PathBuf> {
    let dir = dirs::data_local_dir()
        .ok_or_else(|| anyhow::anyhow!("Could not find local app data directory"))?
        .join("alt-vi")
        .join("profiles");
    
    fs::create_dir_all(&dir).await?;
    Ok(dir)
}

pub async fn list_profiles() -> Result<Vec<GameProfile>> {
    let dir = get_profiles_dir().await?;
    let mut profiles = Vec::new();
    
    let mut entries = fs::read_dir(&dir).await?;
    while let Some(entry) = entries.next_entry().await? {
        if entry.file_type().await?.is_dir() {
            let profile_dir = entry.path();
            let meta_file = profile_dir.join("profile.json");
            
            if meta_file.exists() {
                if let Ok(content) = fs::read_to_string(&meta_file).await {
                    if let Ok(profile) = serde_json::from_str::<GameProfile>(&content) {
                        profiles.push(profile);
                    }
                }
            }
        }
    }
    
    profiles.sort_by(|a, b| b.last_used.unwrap_or(a.created).cmp(&a.last_used.unwrap_or(b.created)));
    Ok(profiles)
}

pub async fn create_profile(name: String, settings: ProfileSettings) -> Result<GameProfile> {
    let dir = get_profiles_dir().await?.join(&name);
    fs::create_dir_all(&dir).await?;
    
    let profile = GameProfile {
        name: name.clone(),
        path: dir.clone(),
        created: chrono::Utc::now(),
        last_used: None,
        settings,
        mods: Vec::new(),
        resources: Vec::new(),
    };
    
    let meta_file = dir.join("profile.json");
    let json = serde_json::to_string_pretty(&profile)?;
    fs::write(&meta_file, json).await?;
    
    // Create subdirectories
    fs::create_dir_all(dir.join("data")).await?;
    fs::create_dir_all(dir.join("cache")).await?;
    fs::create_dir_all(dir.join("mods")).await?;
    fs::create_dir_all(dir.join("resources")).await?;
    
    Ok(profile)
}

pub async fn delete_profile(name: String) -> Result<()> {
    let dir = get_profiles_dir().await?.join(&name);
    if dir.exists() {
        fs::remove_dir_all(&dir).await?;
    }
    Ok(())
}

pub async fn update_profile_last_used(name: &str) -> Result<()> {
    let dir = get_profiles_dir().await?.join(name);
    let meta_file = dir.join("profile.json");
    
    if meta_file.exists() {
        let content = fs::read_to_string(&meta_file).await?;
        let mut profile: GameProfile = serde_json::from_str(&content)?;
        profile.last_used = Some(chrono::Utc::now());
        let json = serde_json::to_string_pretty(&profile)?;
        fs::write(&meta_file, json).await?;
    }
    
    Ok(())
}

pub async fn get_profile_data_dir(name: &str) -> Result<PathBuf> {
    let dir = get_profiles_dir().await?.join(name).join("data");
    fs::create_dir_all(&dir).await?;
    Ok(dir)
}

pub async fn get_profile_cache_dir(name: &str) -> Result<PathBuf> {
    let dir = get_profiles_dir().await?.join(name).join("cache");
    fs::create_dir_all(&dir).await?;
    Ok(dir)
}