//! Game launch logic

use std::path::PathBuf;
use anyhow::Result;
use tokio::process::Command;

#[derive(Debug, Clone, serde::Deserialize, serde::Serialize)]
pub struct LaunchConfig {
    pub vodka_path: PathBuf,
    pub game_path: PathBuf,
    pub profile: Option<String>,
    pub extra_args: Vec<String>,
    pub environment: Vec<(String, String)>,
}

pub async fn launch_game(config: LaunchConfig) -> Result<u32> {
    let vodka_exe = config.vodka_path.join("vodka.exe");
    let game_exe = config.game_path.join("game_scarlett_master.exe");
    
    if !vodka_exe.exists() {
        anyhow::bail!("vodka.exe not found at {:?}", vodka_exe);
    }
    
    if !game_exe.exists() {
        anyhow::bail!("Game executable not found at {:?}", game_exe);
    }
    
    let mut cmd = Command::new(&vodka_exe);
    cmd.arg("run")
        .arg(&game_exe)
        .arg("--execute");
    
    if let Some(profile) = config.profile {
        cmd.arg("--profile").arg(profile);
    }
    
    for arg in config.extra_args {
        cmd.arg(arg);
    }
    
    let data_dir = dirs::data_local_dir()
        .unwrap_or_default()
        .join("alt-vi")
        .join("data");
    let cache_dir = dirs::cache_dir()
        .unwrap_or_default()
        .join("alt-vi")
        .join("cache");
    
    cmd.env("LARP_DATA_DIR", &data_dir);
    cmd.env("LARP_CACHE_DIR", &cache_dir);
    cmd.env_remove("VIMP_SERVER");
    cmd.env_remove("VIMP_NO_SAVE");
    cmd.env_remove("VIMP_ONLINE_DATA_DIR");
    
    for (key, value) in config.environment {
        cmd.env(key, value);
    }
    
    let mut child = cmd.spawn()?;
    let exit_status = child.wait().await?;
    
    Ok(exit_status.code().unwrap_or(-1) as u32)
}

pub async fn launch_game_detached(config: LaunchConfig) -> Result<()> {
    let vodka_exe = config.vodka_path.join("vodka.exe");
    let game_exe = config.game_path.join("game_scarlett_master.exe");
    
    let mut cmd = Command::new(&vodka_exe);
    cmd.arg("run")
        .arg(&game_exe)
        .arg("--execute");
    
    for arg in config.extra_args {
        cmd.arg(arg);
    }
    
    let data_dir = dirs::data_local_dir()
        .unwrap_or_default()
        .join("alt-vi")
        .join("data");
    let cache_dir = dirs::cache_dir()
        .unwrap_or_default()
        .join("alt-vi")
        .join("cache");
    
    cmd.env("LARP_DATA_DIR", &data_dir);
    cmd.env("LARP_CACHE_DIR", &cache_dir);
    cmd.env_remove("VIMP_SERVER");
    cmd.env_remove("VIMP_NO_SAVE");
    
    for (key, value) in config.environment {
        cmd.env(key, value);
    }
    
    cmd.spawn()?;
    Ok(())
}