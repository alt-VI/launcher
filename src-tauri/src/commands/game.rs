//! Game-related Tauri commands

use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;

use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};
use tokio::process::Command as AsyncCommand;

use crate::LauncherState;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct GameStatus {
    pub installed: bool,
    pub path: Option<String>,
    pub version: Option<String>,
    pub build: Option<String>,
    pub vodka_installed: bool,
    pub vodka_version: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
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

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct RuntimeStatus {
    pub name: String,
    pub installed: bool,
    pub version: Option<String>,
    pub required: bool,
}

#[tauri::command]
pub async fn get_game_status(state: State<'_, LauncherState>) -> Result<GameStatus, String> {
    let settings = state.settings.lock().unwrap().clone();
    
    let game_path = settings.game_install_path.as_ref().and_then(|p| {
        let path = PathBuf::from(p);
        if path.exists() { Some(path) } else { None }
    });
    
    let vodka_path = settings.vodka_path.as_ref().and_then(|p| {
        let path = PathBuf::from(p);
        if path.exists() { Some(path) } else { None }
    });
    
    let mut status = GameStatus {
        installed: game_path.is_some(),
        path: game_path.as_ref().map(|p| p.to_string_lossy().to_string()),
        version: None,
        build: None,
        vodka_installed: vodka_path.is_some(),
        vodka_version: None,
    };
    
    // Try to detect game version from metadata
    if let Some(ref path) = game_path {
        if let Ok(version) = detect_game_version(path).await {
            status.version = Some(version);
        }
        if let Ok(build) = detect_game_build(path).await {
            status.build = Some(build);
        }
    }
    
    // Try to detect VODKA version
    if let Some(ref path) = vodka_path {
        if let Ok(version) = detect_vodka_version(path).await {
            status.vodka_version = Some(version);
        }
    }
    
    Ok(status)
}

#[tauri::command]
pub async fn detect_game_installation(
    app: AppHandle,
    state: State<'_, LauncherState>,
) -> Result<GameStatus, String> {
    // Common installation paths for GTA VI (Xbox Series version via compatibility layer)
    let common_paths = vec![
        // Windows Store / Xbox Game Pass
        dirs::data_local_dir().map(|p| p.join("Packages").join("RockstarGames.GTAVI_*").join("SystemAppData").join("wgs")),
        // Steam (if available)
        dirs::data_dir().map(|p| p.join("Steam").join("steamapps").join("common").join("Grand Theft Auto VI")),
        // Custom paths from VODKA
        dirs::data_local_dir().map(|p| p.join("larp").join("data")),
    ];
    
    for path_opt in common_paths {
        if let Some(path) = path_opt {
            if path.exists() {
                // Found potential installation
                let mut status = GameStatus {
                    installed: true,
                    path: Some(path.to_string_lossy().to_string()),
                    version: None,
                    build: None,
                    vodka_installed: false,
                    vodka_version: None,
                };
                
                if let Ok(version) = detect_game_version(&path).await {
                    status.version = Some(version);
                }
                if let Ok(build) = detect_game_build(&path).await {
                    status.build = Some(build);
                }
                
                // Update settings
                let mut settings = state.settings.lock().unwrap();
                settings.game_install_path = Some(path.to_string_lossy().to_string());
                drop(settings);
                
                return Ok(status);
            }
        }
    }
    
    Err("Game installation not found".to_string())
}

#[tauri::command]
pub async fn launch_game(
    app: AppHandle,
    state: State<'_, LauncherState>,
    args: Option<Vec<String>>,
) -> Result<(), String> {
    let settings = state.settings.lock().unwrap().clone();
    
    let vodka_path = settings.vodka_path.ok_or("VODKA not configured")?;
    let game_path = settings.game_install_path.ok_or("Game not configured")?;
    
    let vodka_exe = PathBuf::from(&vodka_path).join("vodka.exe");
    if !vodka_exe.exists() {
        return Err("vodka.exe not found".to_string());
    }
    
    let game_exe = PathBuf::from(&game_path).join("game_scarlett_master.exe");
    if !game_exe.exists() {
        return Err("Game executable not found".to_string());
    }
    
    let mut cmd = AsyncCommand::new(&vodka_exe);
    cmd.arg("run")
        .arg(&game_exe)
        .arg("--execute");
    
    if let Some(extra_args) = args {
        cmd.args(extra_args);
    }
    
    // Set up environment for VODKA
    cmd.env("LARP_DATA_DIR", dirs::data_local_dir().unwrap_or_default().join("alt-vi").join("data"));
    cmd.env("LARP_CACHE_DIR", dirs::cache_dir().unwrap_or_default().join("alt-vi").join("cache"));
    
    cmd.spawn()
        .map_err(|e| format!("Failed to launch game: {}", e))?;
    
    Ok(())
}

#[tauri::command]
pub async fn prepare_game_profile(
    app: AppHandle,
    state: State<'_, LauncherState>,
    profile_name: String,
) -> Result<(), String> {
    let settings = state.settings.lock().unwrap().clone();
    let game_path = settings.game_install_path.ok_or("Game not configured")?;
    let vodka_path = settings.vodka_path.ok_or("VODKA not configured")?;
    
    let vodka_exe = PathBuf::from(&vodka_path).join("vodka.exe");
    let profile_dir = dirs::data_local_dir()
        .unwrap_or_default()
        .join("alt-vi")
        .join("profiles")
        .join(&profile_name);
    
    std::fs::create_dir_all(&profile_dir)
        .map_err(|e| format!("Failed to create profile directory: {}", e))?;
    
    let mut cmd = AsyncCommand::new(&vodka_exe);
    cmd.arg("prepare-shaders")
        .arg(&game_path)
        .arg("--pipelines")
        .env("LARP_DATA_DIR", &profile_dir.join("data"))
        .env("LARP_CACHE_DIR", &profile_dir.join("cache"));
    
    let output = cmd.output()
        .await
        .map_err(|e| format!("Failed to prepare profile: {}", e))?;
    
    if !output.status.success() {
        return Err(format!("Profile preparation failed: {}", String::from_utf8_lossy(&output.stderr)));
    }
    
    Ok(())
}

#[tauri::command]
pub async fn get_graphics_settings(
    state: State<'_, LauncherState>,
) -> Result<GraphicsSettings, String> {
    // Load from settings file or return defaults
    let settings = state.settings.lock().unwrap().clone();
    
    // Try to load from VODKA settings.ini
    if let Some(ref vodka_path) = settings.vodka_path {
        let settings_ini = PathBuf::from(vodka_path).join("settings.ini");
        if settings_ini.exists() {
            return parse_vodka_settings(&settings_ini).await;
        }
    }
    
    Ok(GraphicsSettings::default())
}

#[tauri::command]
pub async fn set_graphics_settings(
    state: State<'_, LauncherState>,
    settings: GraphicsSettings,
) -> Result<(), String> {
    let launcher_settings = state.settings.lock().unwrap().clone();
    
    if let Some(ref vodka_path) = launcher_settings.vodka_path {
        let settings_ini = PathBuf::from(vodka_path).join("settings.ini");
        write_vodka_settings(&settings_ini, &settings).await?;
    }
    
    Ok(())
}

#[tauri::command]
pub async fn get_runtimes_status(
    state: State<'_, LauncherState>,
) -> Result<Vec<RuntimeStatus>, String> {
    let settings = state.settings.lock().unwrap().clone();
    
    let mut runtimes = vec![
        RuntimeStatus { name: "Direct3D 12 Agility SDK".to_string(), installed: false, version: None, required: true },
        RuntimeStatus { name: "DLSS".to_string(), installed: false, version: None, required: false },
        RuntimeStatus { name: "FidelityFX (FSR)".to_string(), installed: false, version: None, required: false },
        RuntimeStatus { name: "Streamline".to_string(), installed: false, version: None, required: false },
        RuntimeStatus { name: "MFG-Unlocker".to_string(), installed: false, version: None, required: false },
        RuntimeStatus { name: "SDL3".to_string(), installed: false, version: None, required: false },
    ];
    
    if let Some(ref vodka_path) = settings.vodka_path {
        let runtime_dir = PathBuf::from(vodka_path).join("runtimes");
        if runtime_dir.exists() {
            for runtime in &mut runtimes {
                let runtime_path = runtime_dir.join(runtime.name.to_lowercase().replace(' ', "-"));
                if runtime_path.exists() {
                    runtime.installed = true;
                    // Try to read version
                    if let Ok(version) = read_runtime_version(&runtime_path).await {
                        runtime.version = Some(version);
                    }
                }
            }
        }
    }
    
    Ok(runtimes)
}

#[tauri::command]
pub async fn install_runtime(
    app: AppHandle,
    state: State<'_, LauncherState>,
    runtime_name: String,
) -> Result<(), String> {
    let settings = state.settings.lock().unwrap().clone();
    let vodka_path = settings.vodka_path.ok_or("VODKA not configured")?;
    
    let get_runtimes_script = PathBuf::from(&vodka_path).join("scripts").join("get-runtimes.ps1");
    if !get_runtimes_script.exists() {
        return Err("get-runtimes.ps1 not found".to_string());
    }
    
    let component = match runtime_name.as_str() {
        "Direct3D 12 Agility SDK" => "D3D12",
        "DLSS" => "DLSS",
        "FidelityFX (FSR)" => "FSR",
        "Streamline" => "Streamline",
        "MFG-Unlocker" => "MFG",
        "SDL3" => "SDL3",
        _ => return Err("Unknown runtime".to_string()),
    };
    
    let mut cmd = AsyncCommand::new("powershell");
    cmd.arg("-ExecutionPolicy")
        .arg("Bypass")
        .arg("-File")
        .arg(&get_runtimes_script)
        .arg("-Components")
        .arg(component);
    
    let output = cmd.output()
        .await
        .map_err(|e| format!("Failed to install runtime: {}", e))?;
    
    if !output.status.success() {
        return Err(format!("Runtime installation failed: {}", String::from_utf8_lossy(&output.stderr)));
    }
    
    Ok(())
}

async fn detect_game_version(path: &Path) -> Result<String> {
    // Check for MicrosoftGame.config or appxmanifest.xml
    let config_file = path.join("MicrosoftGame.config");
    if config_file.exists() {
        let content = tokio::fs::read_to_string(&config_file).await?;
        // Parse version from config
        if let Some(start) = content.find("<Version>") {
            let start = start + 9;
            if let Some(end) = content[start..].find("</Version>") {
                return Ok(content[start..start+end].to_string());
            }
        }
    }
    
    // Check appxmanifest.xml
    let manifest = path.join("AppxManifest.xml");
    if manifest.exists() {
        let content = tokio::fs::read_to_string(&manifest).await?;
        if let Some(start) = content.find("Version=\"") {
            let start = start + 9;
            if let Some(end) = content[start..].find("\"") {
                return Ok(content[start..start+end].to_string());
            }
        }
    }
    
    Ok("Unknown".to_string())
}

async fn detect_game_build(path: &Path) -> Result<String> {
    // Try to get build from executable
    let exe = path.join("game_scarlett_master.exe");
    if exe.exists() {
        // Could use goblin to parse PE and get version info
        return Ok("1.0.2.1".to_string()); // Known supported build
    }
    Ok("Unknown".to_string())
}

async fn detect_vodka_version(path: &Path) -> Result<String> {
    let exe = path.join("vodka.exe");
    if exe.exists() {
        let output = AsyncCommand::new(&exe).arg("--version").output().await?;
        if output.status.success() {
            return Ok(String::from_utf8_lossy(&output.stdout).trim().to_string());
        }
    }
    Ok("Unknown".to_string())
}

async fn parse_vodka_settings(path: &Path) -> Result<GraphicsSettings> {
    let content = tokio::fs::read_to_string(path).await?;
    let mut settings = GraphicsSettings::default();
    
    for line in content.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') || line.starts_with(';') {
            continue;
        }
        if let Some((key, value)) = line.split_once('=') {
            let key = key.trim();
            let value = value.trim();
            match key {
                "resolution" => settings.resolution = value.to_string(),
                "fullscreen" => settings.fullscreen = value.parse().unwrap_or(false),
                "vsync" => settings.vsync = value.parse().unwrap_or(false),
                "upscaler" => settings.upscaler = value.to_string(),
                "upscaler_mode" => settings.upscaler_mode = value.to_string(),
                "frame_generation" => settings.frame_generation = value.to_string(),
                "reflex" => settings.reflex = value.parse().unwrap_or(false),
                "hdr_enabled" => settings.hdr_enabled = value.parse().unwrap_or(false),
                "hdr_peak_brightness" => settings.hdr_peak_brightness = value.parse().unwrap_or(1000),
                "hdr_black_level" => settings.hdr_black_level = value.parse().unwrap_or(50),
                "hdr_brightness" => settings.hdr_brightness = value.parse().unwrap_or(50),
                "hdr_paper_white" => settings.hdr_hud_brightness = value.parse().unwrap_or(150),
                "ultrawide" => settings.ultrawide = value.parse().unwrap_or(false),
                "fov" => settings.fov = value.parse().unwrap_or(90),
                "motion_blur" => settings.motion_blur = value.parse().unwrap_or(true),
                "depth_of_field" => settings.depth_of_field = value.parse().unwrap_or(true),
                "vignette" => settings.vignette = value.parse().unwrap_or(true),
                "aim_vignette" => settings.aim_vignette = value.parse().unwrap_or(true),
                "dark_edges" => settings.dark_edges = value.parse().unwrap_or(true),
                "heat_haze" => settings.heat_haze = value.parse().unwrap_or(true),
                "ray_tracing" => settings.ray_tracing = value.parse().unwrap_or(false),
                "ray_tracing_quality" => settings.ray_tracing_quality = value.to_string(),
                _ => {}
            }
        }
    }
    
    Ok(settings)
}

async fn write_vodka_settings(path: &Path, settings: &GraphicsSettings) -> Result<()> {
    let content = format!(
        r#"# VODKA Settings - Generated by alt-VI Launcher
resolution = {}
fullscreen = {}
vsync = {}
upscaler = {}
upscaler_mode = {}
frame_generation = {}
reflex = {}
hdr_enabled = {}
hdr_peak_brightness = {}
hdr_black_level = {}
hdr_brightness = {}
hdr_paper_white = {}
ultrawide = {}
fov = {}
motion_blur = {}
depth_of_field = {}
vignette = {}
aim_vignette = {}
dark_edges = {}
heat_haze = {}
ray_tracing = {}
ray_tracing_quality = {}
"#,
        settings.resolution,
        settings.fullscreen,
        settings.vsync,
        settings.upscaler,
        settings.upscaler_mode,
        settings.frame_generation,
        settings.reflex,
        settings.hdr_enabled,
        settings.hdr_peak_brightness,
        settings.hdr_black_level,
        settings.hdr_brightness,
        settings.hdr_hud_brightness,
        settings.ultrawide,
        settings.fov,
        settings.motion_blur,
        settings.depth_of_field,
        settings.vignette,
        settings.aim_vignette,
        settings.dark_edges,
        settings.heat_haze,
        settings.ray_tracing,
        settings.ray_tracing_quality,
    );
    
    tokio::fs::write(path, content).await?;
    Ok(())
}

async fn read_runtime_version(path: &Path) -> Result<String> {
    // Try to read version from a version file or executable
    let version_file = path.join("version.txt");
    if version_file.exists() {
        return Ok(tokio::fs::read_to_string(version_file).await?.trim().to_string());
    }
    Ok("Unknown".to_string())
}

impl Default for GraphicsSettings {
    fn default() -> Self {
        Self {
            resolution: "1920x1080".to_string(),
            fullscreen: true,
            vsync: false,
            upscaler: "dlss".to_string(),
            upscaler_mode: "quality".to_string(),
            frame_generation: "2x".to_string(),
            reflex: true,
            hdr_enabled: false,
            hdr_peak_brightness: 1000,
            hdr_black_level: 50,
            hdr_brightness: 50,
            hdr_hud_brightness: 150,
            ultrawide: false,
            fov: 90,
            motion_blur: true,
            depth_of_field: true,
            vignette: true,
            aim_vignette: true,
            dark_edges: true,
            heat_haze: true,
            ray_tracing: false,
            ray_tracing_quality: "medium".to_string(),
        }
    }
}