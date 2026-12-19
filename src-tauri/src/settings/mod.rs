//! Settings management

use std::path::PathBuf;
use anyhow::Result;
use serde::{Deserialize, Serialize};
use tokio::fs;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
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
    pub vimp_voice_enabled: bool,
    pub vimp_voice_input_device: Option<String>,
    pub vimp_voice_output_device: Option<String>,
    pub graphics: GraphicsSettings,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct GraphicsSettings {
    pub resolution: String,
    pub fullscreen: bool,
    pub vsync: bool,
    pub upscaler: String,
    pub upscaler_mode: String,
    pub frame_generation: String,
    pub reflex: bool,
    pub hdr_enabled: bool,
    pub hdr_peak_brightness: u32,
    pub hdr_black_level: u32,
    pub hdr_brightness: u32,
    pub hdr_hud_brightness: u32,
    pub ultrawide: bool,
    pub fov: u32,
    pub motion_blur: bool,
    pub depth_of_field: bool,
    pub vignette: bool,
    pub aim_vignette: bool,
    pub dark_edges: bool,
    pub heat_haze: bool,
    pub ray_tracing: bool,
    pub ray_tracing_quality: String,
}

pub async fn get_config_dir() -> Result<PathBuf> {
    let dir = dirs::config_dir()
        .ok_or_else(|| anyhow::anyhow!("Could not find config directory"))?
        .join("alt-vi-launcher");
    
    fs::create_dir_all(&dir).await?;
    Ok(dir)
}

pub async fn load_settings() -> Result<LauncherSettings> {
    let config_dir = get_config_dir().await?;
    let settings_file = config_dir.join("settings.json");
    
    if settings_file.exists() {
        let content = fs::read_to_string(&settings_file).await?;
        let settings: LauncherSettings = serde_json::from_str(&content)?;
        Ok(settings)
    } else {
        Ok(LauncherSettings::default())
    }
}

pub async fn save_settings(settings: &LauncherSettings) -> Result<()> {
    let config_dir = get_config_dir().await?;
    let settings_file = config_dir.join("settings.json");
    
    let json = serde_json::to_string_pretty(settings)?;
    fs::write(&settings_file, json).await?;
    
    Ok(())
}

pub async fn reset_settings() -> Result<()> {
    let config_dir = get_config_dir().await?;
    let settings_file = config_dir.join("settings.json");
    
    if settings_file.exists() {
        fs::remove_file(&settings_file).await?;
    }
    
    Ok(())
}