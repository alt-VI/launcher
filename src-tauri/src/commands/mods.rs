//! Mod management commands (ASI plugins, DLL mods, Lua scripts)

use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};
use tauri_plugin_opener::OpenerExt;

use crate::LauncherState;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ModEntry {
    pub name: String,
    pub filename: String,
    pub enabled: bool,
    pub version: String,
    pub description: String,
    #[serde(rename = "type")]
    pub mod_type: String,
    pub path: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct InstalledMods {
    pub asi: Vec<ModEntry>,
    pub dll: Vec<ModEntry>,
    pub lua: Vec<ModEntry>,
}

fn mods_root() -> PathBuf {
    dirs::data_local_dir()
        .unwrap_or_default()
        .join("alt-vi")
        .join("mods")
}

fn kind_dir(kind: &str) -> Result<PathBuf, String> {
    let sub = match kind.to_lowercase().as_str() {
        "asi" => "asi",
        "dll" => "dll",
        "lua" => "lua",
        _ => return Err(format!("Unknown mod type: {}", kind)),
    };
    Ok(mods_root().join(sub))
}

fn display_name(filename: &str) -> String {
    let base = filename.strip_suffix(".disabled").unwrap_or(filename);
    PathBuf::from(base)
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| base.to_string())
}

fn scan_dir(dir: &PathBuf, kind: &str) -> Vec<ModEntry> {
    let mut entries = Vec::new();
    let Ok(read_dir) = std::fs::read_dir(dir) else {
        return entries;
    };

    let expected_ext = match kind {
        "asi" => ".asi",
        "dll" => ".dll",
        _ => ".lua",
    };

    for entry in read_dir.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(filename) = path.file_name().map(|n| n.to_string_lossy().to_string()) else {
            continue;
        };
        let lower = filename.to_lowercase();
        if !lower.ends_with(expected_ext) && !lower.ends_with(&format!("{}.disabled", expected_ext)) {
            continue;
        }
        let enabled = !lower.ends_with(".disabled");
        entries.push(ModEntry {
            name: display_name(&filename),
            filename: filename.clone(),
            enabled,
            version: "Unknown".to_string(),
            description: if kind == "lua" {
                "Lua script".to_string()
            } else {
                String::new()
            },
            mod_type: match kind {
                "lua" => "Client".to_string(),
                "asi" => "ASI".to_string(),
                _ => "DLL".to_string(),
            },
            path: path.to_string_lossy().to_string(),
        });
    }

    entries.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    entries
}

#[tauri::command]
pub async fn get_installed_mods() -> Result<InstalledMods, String> {
    // Ensure the standard mod folders exist so "Open Mods Folder" has somewhere to go.
    for slug in ["asi", "dll", "lua"] {
        if let Ok(dir) = kind_dir(slug) {
            let _ = std::fs::create_dir_all(&dir);
        }
    }

    Ok(InstalledMods {
        asi: scan_dir(&kind_dir("asi")?, "asi"),
        dll: scan_dir(&kind_dir("dll")?, "dll"),
        lua: scan_dir(&kind_dir("lua")?, "lua"),
    })
}

fn find_mod_file(kind: &str, name: &str) -> Result<(PathBuf, PathBuf), String> {
    if name.contains('/') || name.contains('\\') || name.contains("..") {
        return Err("Invalid mod name".to_string());
    }
    let dir = kind_dir(kind)?;
    let entries = scan_dir(&dir, kind);
    let found = entries
        .into_iter()
        .find(|m| m.name == name || m.filename == name);
    match found {
        Some(entry) => Ok((dir, PathBuf::from(entry.path))),
        None => Err(format!("Mod not found: {}", name)),
    }
}

#[tauri::command]
pub async fn toggle_mod(kind: String, name: String) -> Result<(), String> {
    let (dir, path) = find_mod_file(&kind, &name)?;
    let filename = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .ok_or_else(|| "Invalid mod file".to_string())?;

    if filename.ends_with(".disabled") {
        let new_name = filename.trim_end_matches(".disabled").to_string();
        std::fs::rename(&path, dir.join(new_name))
            .map_err(|e| format!("Failed to enable mod: {}", e))?;
    } else {
        let new_name = format!("{}.disabled", filename);
        std::fs::rename(&path, dir.join(new_name))
            .map_err(|e| format!("Failed to disable mod: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
pub async fn remove_mod(kind: String, name: String) -> Result<(), String> {
    let (_dir, path) = find_mod_file(&kind, &name)?;
    std::fs::remove_file(&path).map_err(|e| format!("Failed to remove mod: {}", e))?;
    Ok(())
}

#[tauri::command]
pub async fn edit_mod(app: AppHandle, kind: String, name: String) -> Result<(), String> {
    let (_dir, path) = find_mod_file(&kind, &name)?;
    app.opener()
        .open_path(path.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| format!("Failed to open mod: {}", e))?;
    Ok(())
}

#[tauri::command]
pub async fn open_mods_folder(app: AppHandle) -> Result<(), String> {
    let dir = mods_root();
    std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create mods folder: {}", e))?;
    app.opener()
        .open_path(dir.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| format!("Failed to open mods folder: {}", e))?;
    Ok(())
}

#[tauri::command]
pub async fn open_scripts_folder(app: AppHandle) -> Result<(), String> {
    let dir = kind_dir("lua")?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create scripts folder: {}", e))?;
    app.opener()
        .open_path(dir.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| format!("Failed to open scripts folder: {}", e))?;
    Ok(())
}

#[tauri::command]
pub async fn create_new_lua_script(_state: State<'_, LauncherState>) -> Result<String, String> {
    let dir = kind_dir("lua")?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create scripts folder: {}", e))?;

    let mut index = 1;
    let path = loop {
        let candidate = if index == 1 {
            dir.join("script.lua")
        } else {
            dir.join(format!("script_{}.lua", index))
        };
        if !candidate.exists() && !dir.join(format!("{}.disabled", candidate.file_name().unwrap().to_string_lossy())).exists() {
            break candidate;
        }
        index += 1;
    };

    let template = "-- alt:VI Lua script\n-- Native reference available in the launcher\n\nCitizen.CreateThread(function()\n    while true do\n        Citizen.Wait(0)\n    end\nend)\n";
    std::fs::write(&path, template).map_err(|e| format!("Failed to create script: {}", e))?;
    Ok(path.to_string_lossy().to_string())
}
