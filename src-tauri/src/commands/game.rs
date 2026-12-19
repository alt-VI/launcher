//! Game-related Tauri commands

use std::path::{Path, PathBuf};
use std::process::Stdio;

use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, State};
use tokio::io::{AsyncBufReadExt, AsyncReadExt, BufReader};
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
    /// True when every runtime component (D3D12, DLSS, FSR, XeSS, Streamline,
    /// MFG-Unlocker, SDL3) has been downloaded and detected.
    pub runtimes_ready: bool,
    /// True when the gameplay shader cache has been prepared (or populated).
    pub shaders_ready: bool,
    /// Number of cached shader files detected under the shader cache folder.
    pub shader_cache_entries: u64,
    /// Launcher-owned shader cache directory.
    pub shader_cache_path: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct ShaderCacheStatus {
    pub ready: bool,
    pub entries: u64,
    pub cache_path: String,
    pub prepared_at: Option<String>,
    pub prepared_total: Option<u64>,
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

/// Outcome of a long-running launcher task (Get Runtimes / Prepare Shaders).
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct TaskResult {
    pub success: bool,
    pub output: String,
}

fn combine_output(output: &std::process::Output) -> String {
    let mut text = String::new();
    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);
    if !stdout.trim().is_empty() {
        text.push_str(stdout.trim_end());
    }
    if !stderr.trim().is_empty() {
        if !text.is_empty() {
            text.push_str("\n");
        }
        text.push_str(stderr.trim_end());
    }
    if text.is_empty() {
        text = format!("Process exited with {}", output.status);
    }
    // Keep the returned log to a sane size for the UI.
    const MAX: usize = 16_000;
    if text.len() > MAX {
        let mut cut = text.len() - MAX;
        while !text.is_char_boundary(cut) {
            cut += 1;
        }
        text = format!("...\n{}", &text[cut..]);
    }
    text
}

/// Progress payload emitted on the `get-runtimes-progress` Tauri event while
/// `get-runtimes.ps1` downloads and verifies each runtime.
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct RuntimesProgress {
    pub percent: f64,
    pub message: String,
    #[serde(default)]
    pub stage: String,
}

/// Step 1 of the 3-click flow: run the bundled `get-runtimes.ps1` for every
/// runtime component against the auto-provisioned VODKA directory. Streams
/// machine-readable progress markers to the UI as real-time events.
#[tauri::command]
pub async fn run_get_runtimes(
    app: AppHandle,
    state: State<'_, LauncherState>,
) -> Result<TaskResult, String> {
    let settings = state.settings.lock().unwrap().clone();
    let layout = crate::commands::runtime::ensure_runtime_layout()?;
    let vodka_dir = crate::commands::runtime::resolve_vodka_dir(
        settings.vodka_path.as_deref(),
        settings.game_install_path.as_deref(),
    )
    .unwrap_or_else(|| layout.vodka_dir.clone());

    // Make sure the script is available inside the resolved VODKA directory.
    let script = layout.get_runtimes_script();
    if !script.is_file() {
        return Err(format!(
            "Bundled get-runtimes.ps1 is missing at {}",
            script.display()
        ));
    }
    let vodka_script = vodka_dir.join("scripts").join("get-runtimes.ps1");
    if let Some(parent) = vodka_script.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let _ = std::fs::copy(&script, &vodka_script);

    let components = "D3D12,DLSS,Streamline,MFG,FSR,XeSS,SDL3";
    let mut cmd = AsyncCommand::new("powershell");
    cmd.arg("-NoProfile")
        .arg("-ExecutionPolicy")
        .arg("Bypass")
        .arg("-File")
        .arg(&vodka_script)
        .arg("-Destination")
        .arg(&vodka_dir)
        .arg("-Components")
        .arg(components)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to run get-runtimes.ps1: {}", e))?;

    let emit_progress = |percent: f64, message: &str, stage: &str| {
        let _ = app.emit(
            "get-runtimes-progress",
            RuntimesProgress {
                percent: percent.clamp(0.0, 100.0),
                message: message.to_string(),
                stage: stage.to_string(),
            },
        );
    };
    emit_progress(0.0, "Starting runtime verification...", "start");

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let stderr_task = tokio::spawn(async move {
        let mut buf = Vec::new();
        if let Some(mut err) = stderr {
            let _ = err.read_to_end(&mut buf).await;
        }
        buf
    });

    let mut output = String::new();
    let mut last_percent = 0.0f64;
    if let Some(out) = stdout {
        let mut reader = BufReader::new(out).lines();
        while let Ok(Some(line)) = reader.next_line().await {
            if let Some(payload) = line.strip_prefix("##ALTVI_PROGRESS##") {
                if let Ok(progress) = serde_json::from_str::<RuntimesProgress>(payload.trim()) {
                    last_percent = last_percent.max(progress.percent);
                    emit_progress(progress.percent, &progress.message, &progress.stage);
                }
                continue;
            }
            if !line.trim().is_empty() {
                if !output.is_empty() {
                    output.push('\n');
                }
                output.push_str(line.trim_end());
            }
        }
    }

    let status = child
        .wait()
        .await
        .map_err(|e| format!("Failed to wait for get-runtimes.ps1: {}", e))?;
    let stderr_bytes = stderr_task.await.unwrap_or_default();
    let stderr_text = String::from_utf8_lossy(&stderr_bytes);
    if !stderr_text.trim().is_empty() {
        if !output.is_empty() {
            output.push('\n');
        }
        output.push_str(stderr_text.trim_end());
    }
    if output.is_empty() {
        output = format!("Process exited with {}", status);
    }
    // Keep the returned log to a sane size for the UI.
    const MAX: usize = 16_000;
    if output.len() > MAX {
        let mut cut = output.len() - MAX;
        while !output.is_char_boundary(cut) {
            cut += 1;
        }
        output = format!("...\n{}", &output[cut..]);
    }

    let success = status.success();
    if success {
        if last_percent < 100.0 {
            emit_progress(100.0, "All runtimes are ready.", "complete");
        }
    } else {
        emit_progress(last_percent, "Runtime setup reported errors. See the log.", "error");
    }

    Ok(TaskResult { success, output })
}

/// Progress payload emitted on the `prepare-shaders-progress` Tauri event while
/// `vodka.exe prepare-shaders` compiles the gameplay shader cache.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct ShaderProgress {
    pub percent: f64,
    pub message: String,
    pub stage: String,
    /// Seconds elapsed since preparation started.
    pub elapsed_secs: u64,
    /// Estimated seconds remaining (0 when unknown).
    pub eta_secs: u64,
    /// Pipelines completed so far (when reported by VODKA).
    pub completed: u64,
    /// Total pipelines (when reported by VODKA).
    pub total: u64,
}

impl Default for ShaderProgress {
    fn default() -> Self {
        Self {
            percent: 0.0,
            message: String::new(),
            stage: String::new(),
            elapsed_secs: 0,
            eta_secs: 0,
            completed: 0,
            total: 0,
        }
    }
}

/// Step 2 of the 3-click flow: compile/prepare shaders through the bundled
/// VODKA runtime (`vodka.exe prepare-shaders <game> --pipelines`).
/// Streams stdout line-by-line, parses pipeline progress, and emits
/// `prepare-shaders-progress` events with elapsed time and ETA.
#[tauri::command]
pub async fn prepare_shaders(
    app: AppHandle,
    state: State<'_, LauncherState>,
) -> Result<TaskResult, String> {
    let settings = state.settings.lock().unwrap().clone();

    let game_dir = crate::commands::runtime::find_game_dir(settings.game_install_path.as_deref())
        .ok_or_else(|| {
            "GTA VI installation was not found automatically. Select your GTA VI folder in Settings once."
                .to_string()
        })?;
    if settings.game_install_path.as_deref() != Some(game_dir.to_string_lossy().as_ref()) {
        let mut s = settings.clone();
        s.game_install_path = Some(game_dir.to_string_lossy().to_string());
        persist_settings(&s)?;
        *state.settings.lock().unwrap() = s;
    }

    let vodka_dir = crate::commands::runtime::resolve_vodka_dir(
        settings.vodka_path.as_deref(),
        settings.game_install_path.as_deref(),
    )
    .ok_or_else(|| "The built-in VODKA runtime was not found in this launcher build.".to_string())?;
    let vodka_exe = vodka_dir.join("vodka.exe");
    if !vodka_exe.is_file() {
        return Err(format!("vodka.exe not found in {}", vodka_dir.display()));
    }

    let base = dirs::data_local_dir().unwrap_or_default().join("alt-vi");
    let data_dir = base.join("profiles").join("default").join("data");
    let cache_dir = base.join("profiles").join("default").join("cache");
    let _ = std::fs::create_dir_all(&data_dir);
    let _ = std::fs::create_dir_all(&cache_dir);

    let start = std::time::Instant::now();
    let mut last_emitted = std::time::Instant::now();

    let mut cmd = AsyncCommand::new(&vodka_exe);
    cmd.arg("prepare-shaders")
        .arg(&game_dir)
        .arg("--pipelines");

    // Honor the user's build-resource profile. "recommended" explicitly uses
    // every detected CPU thread (VODKA caps pipeline workers at 24); "custom"
    // uses the configured worker count when non-zero.
    let configured_workers = settings.build_worker_threads as usize;
    let worker_threads = if configured_workers > 0 {
        Some(configured_workers.min(24).max(1))
    } else if settings.build_profile == "recommended" {
        std::thread::available_parallelism()
            .ok()
            .map(|n| n.get().clamp(1, 24))
    } else {
        None
    };
    if let Some(jobs) = worker_threads {
        cmd.arg("--jobs").arg(jobs.to_string());
        cmd.env("RAYON_NUM_THREADS", jobs.to_string());
    }

    cmd.env("LARP_DATA_DIR", &data_dir)
        .env("LARP_CACHE_DIR", &cache_dir);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd.stdout(Stdio::piped());
    cmd.stderr(Stdio::piped());

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to start VODKA shader preparation: {}", e))?;

    let mut stdout = String::new();
    let mut stderr = String::new();
    let mut completed: u64 = 0;
    let mut total: u64 = 0;

    if let Some(out) = child.stdout.take() {
        let mut reader = BufReader::new(out).lines();
        while let Ok(Some(line)) = reader.next_line().await {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }

            // Parse VODKA shader progress lines like:
            //   "Preparing shader pipeline 12/150 (8%)"
            //   "Compiled pipeline 12/150"
            //   "Shader cache: 45/200 pipelines"
            if let Some(caps) = parse_pipeline_progress(trimmed) {
                completed = caps.0;
                total = caps.1;
            }

            let elapsed = start.elapsed().as_secs();
            let percent = if total > 0 {
                (completed as f64 / total as f64) * 100.0
            } else {
                0.0
            };
            let eta_secs = if total > 0 && completed > 0 {
                let per_pipeline = start.elapsed().as_secs_f64() / completed as f64;
                let remaining = total - completed;
                (per_pipeline * remaining as f64) as u64
            } else {
                0
            };

            // Throttle emissions to at most ~10 Hz.
            if last_emitted.elapsed().as_millis() >= 100 || percent >= 100.0 {
                let _ = app.emit(
                    "prepare-shaders-progress",
                    ShaderProgress {
                        percent: percent.clamp(0.0, 100.0),
                        message: trimmed.to_string(),
                        stage: "prepare".to_string(),
                        elapsed_secs: elapsed,
                        eta_secs,
                        completed,
                        total,
                    },
                );
                last_emitted = std::time::Instant::now();
            }

            if !stdout.is_empty() {
                stdout.push('\n');
            }
            stdout.push_str(trimmed);
        }
    }

    if let Some(err) = child.stderr.take() {
        let mut reader = BufReader::new(err).lines();
        while let Ok(Some(line)) = reader.next_line().await {
            if !stderr.is_empty() {
                stderr.push('\n');
            }
            stderr.push_str(line.trim());
        }
    }

    let status = child
        .wait()
        .await
        .map_err(|e| format!("Failed to wait for shader preparation: {}", e))?;

    let elapsed = start.elapsed().as_secs();
    let success = status.success();

    // Final progress event.
    let _ = app.emit(
        "prepare-shaders-progress",
        ShaderProgress {
            percent: if success { 100.0 } else { 0.0 },
            message: if success {
                "Shader preparation complete.".to_string()
            } else {
                "Shader preparation finished with errors.".to_string()
            },
            stage: if success { "complete".to_string() } else { "error".to_string() },
            elapsed_secs: elapsed,
            eta_secs: 0,
            completed,
            total,
        },
    );

    if success {
        write_shader_prepare_marker(&cache_dir, true, total);
    }

    let combined = if !stderr.is_empty() {
        format!("{}\n\nSTDERR:\n{}", stdout, stderr)
    } else {
        stdout
    };

    Ok(TaskResult {
        success,
        output: combined,
    })
}

/// Parse pipeline progress from a VODKA shader log line.
/// Returns (completed, total) when a pattern like "12/150" or "8%" is found.
fn parse_pipeline_progress(line: &str) -> Option<(u64, u64)> {
    // Match patterns like "12/150", "12 / 150", "12 of 150"
    let re_split = |s: &str| -> Option<(u64, u64)> {
        let parts: Vec<&str> = s.split('/').collect();
        if parts.len() == 2 {
            let a = parts[0].trim().parse::<u64>().ok()?;
            let b = parts[1].trim().parse::<u64>().ok()?;
            return Some((a, b));
        }
        None
    };

    // Look for "/NNN" patterns in the line.
    if let Some(idx) = line.find('/') {
        let start = line[..idx]
            .split_whitespace()
            .next_back()
            .and_then(|w| w.trim_end_matches(|c: char| !c.is_ascii_digit()).parse::<u64>().ok())
            ?;
        let end = line[idx + 1..]
            .split_whitespace()
            .next()
            .and_then(|w| w.trim_start_matches(|c: char| !c.is_ascii_digit()).parse::<u64>().ok())
            ?;
        if end > 0 {
            return Some((start, end));
        }
    }

    // Look for percentage "NN%" - treat as NN/100.
    if let Some(pct_idx) = line.find('%') {
        let before = line[..pct_idx].trim();
        if let Some(num) = before.split_whitespace().last() {
            if let Ok(pct) = num.parse::<u64>() {
                if pct <= 100 {
                    return Some((pct, 100));
                }
            }
        }
    }

    None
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

    let runtimes_ready = runtimes_all_installed(vodka_path.as_deref());
    let shader_cache = shader_cache_status_at(&profile_cache_dir());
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
        runtimes_ready,
        shaders_ready: shader_cache.ready,
        shader_cache_entries: shader_cache.entries,
        shader_cache_path: Some(shader_cache.cache_path),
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
        ("Intel XeSS", "xess", false),
        ("Streamline", "streamline", false),
        ("MFG-Unlocker", "mfg-unlocker", false),
        ("SDL3", "sdl3", false),
    ]
}

/// Actual files written by `get-runtimes.ps1` for each component. The script
/// places files in sub-folders of the VODKA directory (`D3D12`, `dlss`, `fsr`,
/// `xess`, `streamline`, `mfg`) or directly in the root for SDL3 - not in the
/// legacy `runtimes/<slug>` layout that `get_runtimes_status` used to check.
fn runtime_component_files(slug: &str) -> &'static [&'static str] {
    match slug {
        "d3d12" => &["d3d12core.dll", "d3d12sdklayers.dll"],
        "dlss" => &[
            "nvngx_dlss.dll",
            "nvngx_dlssd.dll",
            "nvngx_latewarp.dll",
        ],
        "fsr" => &[
            "amd_fidelityfx_upscaler_dx12.dll",
            "amd_fidelityfx_framegeneration_dx12.dll",
            "amd_fidelityfx_loader_dx12.dll",
        ],
        "xess" => &["libxess.dll", "libxess_fg.dll", "libxell.dll"],
        "streamline" => &[
            "sl.interposer.dll",
            "sl.common.dll",
            "sl.dlss_g.dll",
            "nvngx_dlssg.dll",
        ],
        "mfg-unlocker" => &["mfgUnlocker.dll"],
        "sdl3" => &["sdl3.dll"],
        _ => &[],
    }
}

/// Index every file under the VODKA directory by lower-cased file name so
/// detection works regardless of folder casing or the legacy
/// `runtimes/<slug>` layout.
fn build_runtime_file_index(
    vodka_dir: &Path,
) -> std::collections::HashMap<String, PathBuf> {
    let mut index = std::collections::HashMap::new();
    for entry in walkdir::WalkDir::new(vodka_dir)
        .max_depth(5)
        .into_iter()
        .filter_map(|entry| entry.ok())
    {
        if !entry.file_type().is_file() {
            continue;
        }
        let Some(name) = entry.file_name().to_str() else {
            continue;
        };
        let parent = entry
            .path()
            .parent()
            .unwrap_or(vodka_dir)
            .to_path_buf();
        index
            .entry(name.to_ascii_lowercase())
            .or_insert(parent);
    }
    index
}

fn locate_runtime_component(
    index: &std::collections::HashMap<String, PathBuf>,
    slug: &str,
) -> Option<PathBuf> {
    runtime_component_files(slug)
        .iter()
        .find_map(|file| index.get(&file.to_ascii_lowercase()).cloned())
}

/// Evaluate runtime component installation from the filesystem without async
/// version probing. Used by both the Runtimes settings page and the Play page
/// preflight/readiness state.
fn runtime_installation_status(
    vodka_path: Option<&Path>,
) -> Vec<(String, String, bool, bool)> {
    let file_index = vodka_path
        .map(build_runtime_file_index)
        .unwrap_or_default();
    runtime_definitions()
        .into_iter()
        .map(|(name, slug, required)| {
            let installed = vodka_path.is_some()
                && locate_runtime_component(&file_index, slug).is_some();
            (name.to_string(), slug.to_string(), required, installed)
        })
        .collect()
}

/// True when every runtime component (not just the required D3D12 one) is
/// present on disk.
pub fn runtimes_all_installed(vodka_path: Option<&Path>) -> bool {
    let statuses = runtime_installation_status(vodka_path);
    !statuses.is_empty() && statuses.iter().all(|(_, _, _, installed)| *installed)
}

#[tauri::command]
pub async fn get_runtimes_status(
    state: State<'_, LauncherState>,
) -> Result<Vec<RuntimeStatus>, String> {
    let settings = state.settings.lock().unwrap().clone();

    let vodka_path = crate::commands::runtime::resolve_vodka_dir(
        settings.vodka_path.as_deref(),
        settings.game_install_path.as_deref(),
    );
    let file_index = vodka_path
        .as_deref()
        .map(build_runtime_file_index)
        .unwrap_or_default();

    let mut runtimes = Vec::new();
    for (name, slug, required, installed) in runtime_installation_status(vodka_path.as_deref()) {
        let mut status = RuntimeStatus {
            name,
            slug,
            installed,
            version: None,
            required,
        };

        if installed {
            if let Some(vodka_dir) = vodka_path.as_deref() {
                if let Some(found_dir) = locate_runtime_component(&file_index, &status.slug) {
                    if let Ok(version) = read_runtime_version(&found_dir).await {
                        status.version = Some(version);
                    } else if let Ok(version) = read_runtime_version(vodka_dir).await {
                        status.version = Some(version);
                    }
                }
            }
        }
        runtimes.push(status);
    }

    Ok(runtimes)
}

fn profile_cache_dir() -> PathBuf {
    dirs::data_local_dir()
        .unwrap_or_default()
        .join("alt-vi")
        .join("profiles")
        .join("default")
        .join("cache")
}

fn shader_prepare_marker(cache_dir: &Path) -> PathBuf {
    cache_dir.join("shaders-prepared.json")
}

fn count_shader_cache_entries(cache_dir: &Path) -> u64 {
    let shaders = cache_dir.join("shaders");
    if !shaders.is_dir() {
        return 0;
    }
    walkdir::WalkDir::new(&shaders)
        .max_depth(2)
        .into_iter()
        .filter_map(|entry| entry.ok())
        .filter(|entry| entry.file_type().is_file())
        .count() as u64
}

/// Determine whether shader preparation is complete. A successful
/// `prepare-shaders` run writes `shaders-prepared.json`; as a fallback, an
/// already-populated cache with translated shader entries also counts as ready.
pub fn shader_cache_status_at(cache_dir: &Path) -> ShaderCacheStatus {
    let entries = count_shader_cache_entries(cache_dir);
    let marker = shader_prepare_marker(cache_dir);
    let mut prepared_at = None;
    let mut prepared_total = None;
    let mut marker_ok = false;
    if let Ok(content) = std::fs::read_to_string(&marker) {
        if let Ok(value) = serde_json::from_str::<serde_json::Value>(&content) {
            marker_ok = value.get("success").and_then(|v| v.as_bool()).unwrap_or(false);
            prepared_at = value
                .get("prepared_at")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string());
            prepared_total = value.get("total").and_then(|v| v.as_u64());
        }
    }
    let ready = (marker_ok || entries > 0) && cache_dir.is_dir();
    ShaderCacheStatus {
        ready,
        entries,
        cache_path: cache_dir.to_string_lossy().to_string(),
        prepared_at,
        prepared_total,
    }
}

/// True when the default profile's shader cache has been prepared/populated.
pub fn shader_cache_ready() -> bool {
    shader_cache_status_at(&profile_cache_dir()).ready
}

#[tauri::command]
pub async fn get_shader_cache_status() -> Result<ShaderCacheStatus, String> {
    Ok(shader_cache_status_at(&profile_cache_dir()))
}

fn write_shader_prepare_marker(cache_dir: &Path, success: bool, total: u64) {
    if !success {
        return;
    }
    let _ = std::fs::create_dir_all(cache_dir);
    let marker = shader_prepare_marker(cache_dir);
    let payload = serde_json::json!({
        "success": true,
        "prepared_at": chrono::Utc::now().to_rfc3339(),
        "total": total,
    });
    let tmp = cache_dir.join("shaders-prepared.json.tmp");
    if std::fs::write(&tmp, payload.to_string()).is_ok() {
        let _ = std::fs::rename(&tmp, &marker);
    }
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
        "xess" | "intel xess" | "intel-xess" => "XeSS",
        "streamline" => "Streamline",
        "mfg-unlocker" | "mfg" => "MFG",
        "sdl3" => "SDL3",
        _ => return Err(format!("Unknown runtime: {}", runtime_name)),
    };

    let mut cmd = AsyncCommand::new("powershell");
    cmd.arg("-NoProfile")
        .arg("-ExecutionPolicy")
        .arg("Bypass")
        .arg("-File")
        .arg(&get_runtimes_script)
        .arg("-Destination")
        .arg(&vodka_path)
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
            combine_output(&output)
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
