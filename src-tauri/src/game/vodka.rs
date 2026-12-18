//! VODKA integration

use std::path::PathBuf;
use anyhow::Result;
use serde::{Deserialize, Serialize};
use tokio::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VodkaInfo {
    pub version: String,
    pub path: PathBuf,
    pub runtimes: Vec<RuntimeInfo>,
    pub shader_cache_size: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RuntimeInfo {
    pub name: String,
    pub version: String,
    pub path: PathBuf,
    pub installed: bool,
}

pub async fn get_vodka_info(vodka_path: &PathBuf) -> Result<VodkaInfo> {
    let exe = vodka_path.join("vodka.exe");
    if !exe.exists() {
        anyhow::bail!("vodka.exe not found");
    }
    
    let output = Command::new(&exe).arg("--version").output().await?;
    let version = if output.status.success() {
        String::from_utf8_lossy(&output.stdout).trim().to_string()
    } else {
        "Unknown".to_string()
    };
    
    let mut runtimes = Vec::new();
    let runtime_dir = vodka_path.join("runtimes");
    if runtime_dir.exists() {
        let runtime_names = vec![
            "d3d12", "dlss", "fsr", "streamline", "mfg-unlocker", "sdl3",
        ];
        
        for name in runtime_names {
            let path = runtime_dir.join(name);
            runtimes.push(RuntimeInfo {
                name: name.to_string(),
                version: "Unknown".to_string(),
                path: path.clone(),
                installed: path.exists(),
            });
        }
    }
    
    let shader_cache_size = calculate_shader_cache_size(vodka_path).await.unwrap_or(0);
    
    Ok(VodkaInfo {
        version,
        path: vodka_path.clone(),
        runtimes,
        shader_cache_size,
    })
}

pub async fn prepare_shaders(
    vodka_path: &PathBuf,
    game_path: &PathBuf,
    mode: ShaderPrepareMode,
) -> Result<()> {
    let exe = vodka_path.join("vodka.exe");
    
    let mut cmd = Command::new(&exe);
    cmd.arg("prepare-shaders")
        .arg(game_path);
    
    match mode {
        ShaderPrepareMode::Fast => cmd.arg("--prepare-mode").arg("fast"),
        ShaderPrepareMode::Balanced => cmd.arg("--prepare-mode").arg("balanced"),
        ShaderPrepareMode::Full => cmd.arg("--pipelines"),
    };
    
    let output = cmd.output().await?;
    
    if !output.status.success() {
        anyhow::bail!("Shader preparation failed: {}", String::from_utf8_lossy(&output.stderr));
    }
    
    Ok(())
}

#[derive(Debug, Clone, Copy)]
pub enum ShaderPrepareMode {
    Fast,
    Balanced,
    Full,
}

pub async fn install_runtime(vodka_path: &PathBuf, runtime: &str) -> Result<()> {
    let script = vodka_path.join("scripts").join("get-runtimes.ps1");
    if !script.exists() {
        anyhow::bail!("get-runtimes.ps1 not found");
    }
    
    let component = match runtime {
        "d3d12" => "D3D12",
        "dlss" => "DLSS",
        "fsr" => "FSR",
        "streamline" => "Streamline",
        "mfg-unlocker" => "MFG",
        "sdl3" => "SDL3",
        _ => anyhow::bail!("Unknown runtime: {}", runtime),
    };
    
    let mut cmd = Command::new("powershell");
    cmd.arg("-ExecutionPolicy")
        .arg("Bypass")
        .arg("-File")
        .arg(&script)
        .arg("-Components")
        .arg(component);
    
    let output = cmd.output().await?;
    
    if !output.status.success() {
        anyhow::bail!("Runtime installation failed: {}", String::from_utf8_lossy(&output.stderr));
    }
    
    Ok(())
}

pub async fn verify_installation(vodka_path: &PathBuf) -> Result<VerificationResult> {
    let mut result = VerificationResult {
        vodka_exe: false,
        launcher_exe: false,
        shader_replace: false,
        runtimes_dir: false,
        scripts_dir: false,
        missing_files: Vec::new(),
    };
    
    let checks = vec![
        ("vodka.exe", vodka_path.join("vodka.exe")),
        ("shader-replace", vodka_path.join("shader-replace")),
        ("runtimes", vodka_path.join("runtimes")),
        ("scripts", vodka_path.join("scripts")),
        ("mods", vodka_path.join("mods")),
        ("scripts/get-runtimes.ps1", vodka_path.join("scripts").join("get-runtimes.ps1")),
    ];
    
    for (name, path) in checks {
        if path.exists() {
            match name {
                "vodka.exe" => result.vodka_exe = true,
                "vodka-launcher.exe" => result.launcher_exe = true,
                "shader-replace" => result.shader_replace = true,
                "runtimes" => result.runtimes_dir = true,
                "scripts" => result.scripts_dir = true,
                _ => {}
            }
        } else {
            result.missing_files.push(name.to_string());
        }
    }

    // The standalone build does not ship the original VODKA launcher GUI; the
    // alt-VI launcher replaces it entirely, so do not flag it as missing.
    result.launcher_exe = true;
    
    Ok(result)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VerificationResult {
    pub vodka_exe: bool,
    pub launcher_exe: bool,
    pub shader_replace: bool,
    pub runtimes_dir: bool,
    pub scripts_dir: bool,
    pub missing_files: Vec<String>,
}

async fn calculate_shader_cache_size(vodka_path: &PathBuf) -> Result<u64> {
    let cache_dir = vodka_path.join("shader_cache");
    if !cache_dir.exists() {
        return Ok(0);
    }
    
    let mut size = 0u64;
    let mut entries = tokio::fs::read_dir(&cache_dir).await?;
    while let Some(entry) = entries.next_entry().await? {
        let metadata = entry.metadata().await?;
        size += metadata.len();
    }
    
    Ok(size)
}