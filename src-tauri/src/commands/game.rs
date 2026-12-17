//! Game-related Tauri commands

use std::path::{Path, PathBuf};

use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};
use tokio::process::Command as AsyncCommand;

use crate::commands::settings::persist_settings;
use crate::LauncherSettings;
use crate::LauncherState;

const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct GameStatus {
    pub installed: bool,
    pub path: Option<String>,
    pub version: Option<String>,
    pub build: Option<String>,
    pub vodka_installed: bool,
    pub vodka_path: Option<String>,
    pub vodka_version: Option<String>,
    pub vimp_installed: bool,
    pub vimp_path: Option<String>,
    pub sixm_installed: bool,
    pub sixm_path: Option<String>,
    pub running: bool,
    pub pid: Option<u32>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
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
    pub slug: String,
    pub installed: bool,
    pub version: Option<String>,
    pub required: bool,
}

fn is_game_dir(path: &Path) -> bool {
    path.join("game_scarlett_master.exe").exists()
        || path.join("MicrosoftGame.config").exists()
        || path.join("AppxManifest.xml").exists()
}

async fn build_game_status(settings: &LauncherSettings) -> GameStatus {
    let game_path = settings
        .game_install_path
        .as_ref()
        .map(PathBuf::from)
        .filter(|p| is_game_dir(p));

    // The compatibility layer is bundled with the launcher; resolve it
    // automatically instead of requiring the user to configure a folder.
    let vodka_path = crate::commands::runtime::resolve_vodka_dir(
        settings.vodka_path.as_deref(),
        settings.game_install_path.as_deref(),
    );

    let vimp_bundle = crate::commands::runtime::resolve_vimp_bundle();
    let sixm_exe = crate::commands::runtime::resolve_sixm_exe();

    let mut status = GameStatus {
        installed: game_path.is_some(),
        path: game_path.as_ref().map(|p| p.to_string_lossy().to_string()),
        version: None,
        build: None,
        vodka_installed: vodka_path.is_some(),
        vodka_path: vodka_path.as_ref().map(|p| p.to_string_lossy().to_string()),
        vodka_version: None,
        vimp_installed: vimp_bundle.is_installed(),
        vimp_path: vimp_bundle
            .display_path()
            .map(|p| p.to_string_lossy().to_string()),
        sixm_installed: sixm_exe.is_some(),
        sixm_path: sixm_exe
            .as_ref()
            .and_then(|p| p.parent().map(|d| d.to_string_lossy().to_string()))
            .or_else(|| sixm_exe.as_ref().map(|p| p.to_string_lossy().to_string())),
        running: false,
        pid: None,
    };

    if let Some(ref path) = game_path {
        if let Ok(version) = detect_game_version(path).await {
            status.version = Some(version);
        }
        if let Ok(build) = detect_game_build(path).await {
            status.build = Some(build);
        }
    }

    if let Some(ref path) = vodka_path {
        if let Ok(version) = detect_vodka_version(path).await {
            status.vodka_version = Some(version);
        }
    }

    status
}

#[tauri::command]
pub async fn get_game_status(state: State<'_, LauncherState>) -> Result<GameStatus, String> {
    let settings = state.settings.lock().unwrap().clone();
    Ok(build_game_status(&settings).await)
}

#[tauri::command]
pub async fn detect_game_installation(
    _app: AppHandle,
    state: State<'_, LauncherState>,
) -> Result<GameStatus, String> {
    let mut settings = state.settings.lock().unwrap().clone();

    let mut found: Option<PathBuf> = None;

    // 1. Prefer a previously configured path that is still valid
    if let Some(configured) = &settings.game_install_path {
        let p = PathBuf::from(configured);
        if is_game_dir(&p) {
            found = Some(p);
        }
    }

    // 2. Otherwise scan known installation locations
    if found.is_none() {
        if let Ok(installations) = crate::game::detection::detect_game_installations().await {
            if let Some(first) = installations.into_iter().next() {
                found = Some(first.path);
            }
        }
    }

    // 3. Known fallback locations
    if found.is_none() {
        let candidates: Vec<PathBuf> = vec![
            dirs::data_dir()
                .unwrap_or_default()
                .join("Steam")
                .join("steamapps")
                .join("common")
                .join("Grand Theft Auto VI"),
            dirs::data_local_dir()
                .unwrap_or_default()
                .join("larp")
                .join("data"),
        ];
        for p in candidates {
            if is_game_dir(&p) {
                found = Some(p);
                break;
            }
        }
    }

    let path = found.ok_or_else(|| {
        "Game installation not found. Use Browse in Settings to select your GTA VI folder."
            .to_string()
    })?;

    settings.game_install_path = Some(path.to_string_lossy().to_string());
    {
        let mut guard = state.settings.lock().unwrap();
        *guard = settings.clone();
    }
    persist_settings(&settings)?;

    Ok(build_game_status(&settings).await)
}

#[tauri::command]
pub async fn detect_vodka_installation(
    _app: AppHandle,
    state: State<'_, LauncherState>,
) -> Result<GameStatus, String> {
    let mut settings = state.settings.lock().unwrap().clone();

    // Bundled runtime resolution (plus any configured/known location).
    let found = crate::commands::runtime::resolve_vodka_dir(
        settings.vodka_path.as_deref(),
        settings.game_install_path.as_deref(),
    );

    let path = found.ok_or_else(|| {
        "The built-in VODKA runtime was not found in this launcher build.".to_string()
    })?;

    settings.vodka_path = Some(path.to_string_lossy().to_string());
    {
        let mut guard = state.settings.lock().unwrap();
        *guard = settings.clone();
    }
    persist_settings(&settings)?;

    Ok(build_game_status(&settings).await)
}

#[tauri::command]
pub async fn verify_vodka_installation(
    state: State<'_, LauncherState>,
) -> Result<crate::game::vodka::VerificationResult, String> {
    let settings = state.settings.lock().unwrap().clone();
    let vodka_path = crate::commands::runtime::resolve_vodka_dir(
        settings.vodka_path.as_deref(),
        settings.game_install_path.as_deref(),
    )
    .ok_or_else(|| "The built-in VODKA runtime was not found in this launcher build.".to_string())?;
    crate::game::vodka::verify_installation(&vodka_path)
        .await
        .map_err(|e| format!("Verification failed: {}", e))
}

#[tauri::command]
pub async fn verify_installation(
    state: State<'_, LauncherState>,
) -> Result<crate::game::vodka::VerificationResult, String> {
    verify_vodka_installation(state).await
}

#[tauri::command]
pub async fn launch_game(
    app: AppHandle,
    state: State<'_, LauncherState>,
    args: Option<Vec<String>>,
) -> Result<(), String> {
    let settings = state.settings.lock().unwrap().clone();

    let vodka_dir = crate::commands::runtime::resolve_vodka_dir(
        settings.vodka_path.as_deref(),
        settings.game_install_path.as_deref(),
    )
    .ok_or_else(|| "The built-in VODKA runtime was not found in this launcher build.".to_string())?;
    let game_path = settings
        .game_install_path
        .clone()
        .filter(|p| is_game_dir(Path::new(p)))
        .or_else(|| {
            crate::commands::runtime::find_game_dir(settings.game_install_path.as_deref())
                .map(|p| p.to_string_lossy().to_string())
        })
        .ok_or_else(|| "GTA VI installation was not found. Locate the game folder in Settings.".to_string())?;

    let vodka_exe = vodka_dir.join("vodka.exe");
    if !vodka_exe.exists() {
        return Err(format!("vodka.exe not found in {}", vodka_dir.display()));
    }

    let game_exe = PathBuf::from(&game_path).join("game_scarlett_master.exe");
    if !game_exe.exists() {
        return Err(format!(
            "Game executable game_scarlett_master.exe not found in {}",
            game_path
        ));
    }

    let mut cmd = AsyncCommand::new(&vodka_exe);
    cmd.arg("run").arg(&game_exe).arg("--execute");

    if let Some(extra_args) = args {
        cmd.args(extra_args);
    }

    // Apply profile isolation when a profile has been loaded.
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
    cmd.env("LARP_DATA_DIR", &data_dir);
    cmd.env("LARP_CACHE_DIR", &cache_dir);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to launch game: {}", e))?;

    crate::launcher::events::emit_game_launched(&app);

    // Watch the child so the UI learns when the game exits.
    let app_handle = app.clone();
    tokio::spawn(async move {
        let code = match child.wait().await {
            Ok(status) => status.code().unwrap_or(-1),
            Err(_) => -1,
        };
        crate::launcher::events::emit_game_exited(&app_handle, code);
    });

    Ok(())
}

#[tauri::command]
pub async fn prepare_game_profile(
    _app: AppHandle,
    state: State<'_, LauncherState>,
    profile_name: String,
) -> Result<(), String> {
    validate_profile_name(&profile_name)?;
    let settings = state.settings.lock().unwrap().clone();
    let game_path = settings
        .game_install_path
        .clone()
        .filter(|p| is_game_dir(Path::new(p)))
        .or_else(|| {
            crate::commands::runtime::find_game_dir(settings.game_install_path.as_deref())
                .map(|p| p.to_string_lossy().to_string())
        })
        .ok_or_else(|| "GTA VI installation was not found.".to_string())?;
    let vodka_path = crate::commands::runtime::resolve_vodka_dir(
        settings.vodka_path.as_deref(),
        settings.game_install_path.as_deref(),
    )
    .ok_or_else(|| "The built-in VODKA runtime was not found in this launcher build.".to_string())?;

    let vodka_exe = vodka_path.join("vodka.exe");
    if !vodka_exe.exists() {
        return Err(format!("vodka.exe not found in {}", vodka_path.display()));
    }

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
        .env("LARP_DATA_DIR", profile_dir.join("data"))
        .env("LARP_CACHE_DIR", profile_dir.join("cache"));
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let output = cmd
        .output()
        .await
        .map_err(|e| format!("Failed to prepare profile: {}", e))?;

    if !output.status.success() {
        return Err(format!(
            "Profile preparation failed: {}",
            String::from_utf8_lossy(&output.stderr)
        ));
    }

    Ok(())
}

fn validate_profile_name(name: &str) -> Result<(), String> {
    let trimmed = name.trim();
    if trimmed.is_empty() || trimmed.len() > 64 {
        return Err("Profile name must be between 1 and 64 characters".to_string());
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == ' ' || c == '-' || c == '_' || c == '.')
    {
        return Err("Profile name contains invalid characters".to_string());
    }
    if trimmed == "." || trimmed == ".." || trimmed.contains("..") {
        return Err("Invalid profile name".to_string());
    }
    Ok(())
}

#[tauri::command]
pub async fn get_graphics_settings(
    state: State<'_, LauncherState>,
) -> Result<GraphicsSettings, String> {
    let settings = state.settings.lock().unwrap().clone();

    if let Some(vodka_path) = crate::commands::runtime::resolve_vodka_dir(
        settings.vodka_path.as_deref(),
        settings.game_install_path.as_deref(),
    ) {
        let settings_ini = vodka_path.join("settings.ini");
        if settings_ini.exists() {
            return parse_vodka_settings(&settings_ini)
                .await
                .map_err(|e| format!("Failed to parse settings: {}", e));
        }
    }

    Ok(settings.graphics)
}

#[tauri::command]
pub async fn set_graphics_settings(
    state: State<'_, LauncherState>,
    settings: GraphicsSettings,
) -> Result<(), String> {
    let mut launcher_settings = state.settings.lock().unwrap().clone();
    launcher_settings.graphics = settings.clone();
    {
        let mut guard = state.settings.lock().unwrap();
        *guard = launcher_settings.clone();
    }
    persist_settings(&launcher_settings)?;

    if let Some(vodka_path) = crate::commands::runtime::resolve_vodka_dir(
        launcher_settings.vodka_path.as_deref(),
        launcher_settings.game_install_path.as_deref(),
    ) {
        let settings_ini = vodka_path.join("settings.ini");
        write_vodka_settings(&settings_ini, &settings)
            .await
            .map_err(|e| format!("Failed to write settings: {}", e))?;
    }

    Ok(())
}

#[tauri::command]
pub async fn apply_graphics_preset(
    state: State<'_, LauncherState>,
    preset: String,
) -> Result<GraphicsSettings, String> {
    let mut graphics = GraphicsSettings::default();
    match preset.as_str() {
        "series-s" | "performance" => {
            graphics.resolution = "1920x1080".to_string();
            graphics.upscaler = "fsr".to_string();
            graphics.upscaler_mode = "performance".to_string();
            graphics.frame_generation = "off".to_string();
            graphics.vsync = true;
            graphics.motion_blur = false;
            graphics.depth_of_field = false;
            graphics.ray_tracing = false;
            graphics.hdr_enabled = false;
            graphics.fov = 85;
        }
        "series-x" | "quality" => {
            graphics.resolution = "3840x2160".to_string();
            graphics.upscaler = "dlss".to_string();
            graphics.upscaler_mode = "quality".to_string();
            graphics.frame_generation = "2x".to_string();
            graphics.vsync = false;
            graphics.reflex = true;
            graphics.motion_blur = true;
            graphics.depth_of_field = true;
            graphics.ray_tracing = true;
            graphics.ray_tracing_quality = "high".to_string();
            graphics.hdr_enabled = true;
            graphics.fov = 90;
        }
        "custom" => {
            return get_graphics_settings(state).await;
        }
        other => return Err(format!("Unknown graphics preset: {}", other)),
    }

    let mut launcher_settings = state.settings.lock().unwrap().clone();
    launcher_settings.graphics = graphics.clone();
    {
        let mut guard = state.settings.lock().unwrap();
        *guard = launcher_settings.clone();
    }
    persist_settings(&launcher_settings)?;

    if let Some(vodka_path) = crate::commands::runtime::resolve_vodka_dir(
        launcher_settings.vodka_path.as_deref(),
        launcher_settings.game_install_path.as_deref(),
    ) {
        let settings_ini = vodka_path.join("settings.ini");
        write_vodka_settings(&settings_ini, &graphics)
            .await
            .map_err(|e| format!("Failed to write settings: {}", e))?;
    }

    Ok(graphics)
}

#[tauri::command]
pub async fn reset_graphics_settings(
    state: State<'_, LauncherState>,
) -> Result<GraphicsSettings, String> {
    let graphics = GraphicsSettings::default();
    let mut launcher_settings = state.settings.lock().unwrap().clone();
    launcher_settings.graphics = graphics.clone();
    {
        let mut guard = state.settings.lock().unwrap();
        *guard = launcher_settings.clone();
    }
    persist_settings(&launcher_settings)?;

    if let Some(vodka_path) = crate::commands::runtime::resolve_vodka_dir(
        launcher_settings.vodka_path.as_deref(),
        launcher_settings.game_install_path.as_deref(),
    ) {
        let settings_ini = vodka_path.join("settings.ini");
        write_vodka_settings(&settings_ini, &graphics)
            .await
            .map_err(|e| format!("Failed to write settings: {}", e))?;
    }

    Ok(graphics)
}

fn runtime_definitions() -> Vec<(&'static str, &'static str, bool)> {
    vec![
        ("Direct3D 12 Agility SDK", "d3d12", true),
        ("DLSS", "dlss", false),
        ("FidelityFX (FSR)", "fsr", false),
        ("Streamline", "streamline", false),
        ("MFG-Unlocker", "mfg-unlocker", false),
        ("SDL3", "sdl3", false),
    ]
}

#[tauri::command]
pub async fn get_runtimes_status(
    state: State<'_, LauncherState>,
) -> Result<Vec<RuntimeStatus>, String> {
    let settings = state.settings.lock().unwrap().clone();

    let mut runtimes = Vec::new();
    for (name, slug, required) in runtime_definitions() {
        let mut status = RuntimeStatus {
            name: name.to_string(),
            slug: slug.to_string(),
            installed: false,
            version: None,
            required,
        };

        if let Some(vodka_path) = crate::commands::runtime::resolve_vodka_dir(
            settings.vodka_path.as_deref(),
            settings.game_install_path.as_deref(),
        ) {
            let runtime_dir = vodka_path.join("runtimes");
            if runtime_dir.exists() {
                let runtime_path = runtime_dir.join(slug);
                if runtime_path.exists() {
                    status.installed = true;
                    if let Ok(version) = read_runtime_version(&runtime_path).await {
                        status.version = Some(version);
                    }
                }
            }
        }
        runtimes.push(status);
    }

    Ok(runtimes)
}

#[tauri::command]
pub async fn install_runtime(
    _app: AppHandle,
    state: State<'_, LauncherState>,
    runtime_name: String,
) -> Result<(), String> {
    let settings = state.settings.lock().unwrap().clone();
    let vodka_path = crate::commands::runtime::resolve_vodka_dir(
        settings.vodka_path.as_deref(),
        settings.game_install_path.as_deref(),
    )
    .ok_or("The built-in VODKA runtime was not found in this launcher build.")?;

    let get_runtimes_script = vodka_path.join("scripts").join("get-runtimes.ps1");
    if !get_runtimes_script.exists() {
        return Err(format!(
            "get-runtimes.ps1 not found in {}",
            vodka_path.join("scripts").display()
        ));
    }

    let key = runtime_name.trim().to_lowercase();
    let component = match key.as_str() {
        "d3d12" | "direct3d 12 agility sdk" | "direct3d-12-agility-sdk" => "D3D12",
        "dlss" => "DLSS",
        "fsr" | "fidelityfx (fsr)" | "fidelityfx-fsr" => "FSR",
        "streamline" => "Streamline",
        "mfg-unlocker" | "mfg" => "MFG",
        "sdl3" => "SDL3",
        _ => return Err(format!("Unknown runtime: {}", runtime_name)),
    };

    let mut cmd = AsyncCommand::new("powershell");
    cmd.arg("-ExecutionPolicy")
        .arg("Bypass")
        .arg("-File")
        .arg(&get_runtimes_script)
        .arg("-Components")
        .arg(component);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let output = cmd
        .output()
        .await
        .map_err(|e| format!("Failed to install runtime: {}", e))?;

    if !output.status.success() {
        return Err(format!(
            "Runtime installation failed: {}",
            String::from_utf8_lossy(&output.stderr)
        ));
    }

    Ok(())
}

async fn detect_game_version(path: &Path) -> Result<String> {
    let config_file = path.join("MicrosoftGame.config");
    if config_file.exists() {
        let content = tokio::fs::read_to_string(&config_file).await?;
        if let Some(start) = content.find("<Version>") {
            let start = start + 9;
            if let Some(end) = content[start..].find("</Version>") {
                return Ok(content[start..start + end].to_string());
            }
        }
    }

    let manifest = path.join("AppxManifest.xml");
    if manifest.exists() {
        let content = tokio::fs::read_to_string(&manifest).await?;
        if let Some(start) = content.find("Version=\"") {
            let start = start + 9;
            if let Some(end) = content[start..].find('"') {
                return Ok(content[start..start + end].to_string());
            }
        }
    }

    Ok("Unknown".to_string())
}

async fn detect_game_build(path: &Path) -> Result<String> {
    let exe = path.join("game_scarlett_master.exe");
    if exe.exists() {
        return Ok("1.0.2.1".to_string());
    }
    Ok("Unknown".to_string())
}

async fn detect_vodka_version(path: &Path) -> Result<String> {
    let exe = path.join("vodka.exe");
    if exe.exists() {
        let mut cmd = AsyncCommand::new(&exe);
        cmd.arg("--version");
        #[cfg(windows)]
        cmd.creation_flags(CREATE_NO_WINDOW);
        let output = cmd.output().await?;
        if output.status.success() {
            let version = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !version.is_empty() {
                return Ok(version);
            }
        }
    }
    Ok("Unknown".to_string())
}

async fn parse_vodka_settings(path: &Path) -> Result<GraphicsSettings> {
    let content = tokio::fs::read_to_string(path)
        .await
        .context("Failed to read settings")?;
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
                "fullscreen" => settings.fullscreen = value.parse().unwrap_or(settings.fullscreen),
                "vsync" => settings.vsync = value.parse().unwrap_or(settings.vsync),
                "upscaler" => settings.upscaler = value.to_string(),
                "upscaler_mode" => settings.upscaler_mode = value.to_string(),
                "frame_generation" => settings.frame_generation = value.to_string(),
                "reflex" => settings.reflex = value.parse().unwrap_or(settings.reflex),
                "hdr_enabled" => settings.hdr_enabled = value.parse().unwrap_or(settings.hdr_enabled),
                "hdr_peak_brightness" => settings.hdr_peak_brightness = value.parse().unwrap_or(settings.hdr_peak_brightness),
                "hdr_black_level" => settings.hdr_black_level = value.parse().unwrap_or(settings.hdr_black_level),
                "hdr_brightness" => settings.hdr_brightness = value.parse().unwrap_or(settings.hdr_brightness),
                "hdr_paper_white" => settings.hdr_hud_brightness = value.parse().unwrap_or(settings.hdr_hud_brightness),
                "hdr_hud_brightness" => settings.hdr_hud_brightness = value.parse().unwrap_or(settings.hdr_hud_brightness),
                "ultrawide" => settings.ultrawide = value.parse().unwrap_or(settings.ultrawide),
                "fov" => settings.fov = value.parse().unwrap_or(settings.fov),
                "motion_blur" => settings.motion_blur = value.parse().unwrap_or(settings.motion_blur),
                "depth_of_field" => settings.depth_of_field = value.parse().unwrap_or(settings.depth_of_field),
                "vignette" => settings.vignette = value.parse().unwrap_or(settings.vignette),
                "aim_vignette" => settings.aim_vignette = value.parse().unwrap_or(settings.aim_vignette),
                "dark_edges" => settings.dark_edges = value.parse().unwrap_or(settings.dark_edges),
                "heat_haze" => settings.heat_haze = value.parse().unwrap_or(settings.heat_haze),
                "ray_tracing" => settings.ray_tracing = value.parse().unwrap_or(settings.ray_tracing),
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

    if let Some(parent) = path.parent() {
        tokio::fs::create_dir_all(parent).await.ok();
    }
    tokio::fs::write(path, content)
        .await
        .context("Failed to write settings")?;
    Ok(())
}

async fn read_runtime_version(path: &Path) -> Result<String> {
    let version_file = path.join("version.txt");
    if version_file.exists() {
        return Ok(tokio::fs::read_to_string(version_file)
            .await
            .context("Failed to read version")?
            .trim()
            .to_string());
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
            frame_generation: "off".to_string(),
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
