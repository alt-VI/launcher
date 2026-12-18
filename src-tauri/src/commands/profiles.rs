//! Game profile commands

use tauri::State;

use crate::game::profiles::{self, GameProfile, ProfileSettings};
use crate::LauncherState;

fn validate_name(name: &str) -> Result<String, String> {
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
    Ok(trimmed.to_string())
}

#[tauri::command]
pub async fn get_profiles() -> Result<Vec<GameProfile>, String> {
    profiles::list_profiles()
        .await
        .map_err(|e| format!("Failed to list profiles: {}", e))
}

#[tauri::command]
pub async fn create_profile(
    state: State<'_, LauncherState>,
    name: String,
    base: Option<String>,
) -> Result<GameProfile, String> {
    let name = validate_name(&name)?;
    let profiles_dir = profiles::get_profiles_dir()
        .await
        .map_err(|e| format!("Failed to get profiles directory: {}", e))?;
    if profiles_dir.join(&name).exists() {
        return Err(format!("Profile '{}' already exists", name));
    }

    let settings = state.settings.lock().unwrap().clone();
    let profile_settings = ProfileSettings {
        graphics: Some(settings.graphics.clone()),
        vimp_server: None,
        vimp_username: settings.vimp_username.clone(),
        voice_enabled: settings.vimp_voice_enabled,
    };

    let profile = profiles::create_profile(name.clone(), profile_settings)
        .await
        .map_err(|e| format!("Failed to create profile: {}", e))?;

    // Optionally seed the profile from another launcher's data if available.
    if let Some(base) = base {
        if base == "larpcity" || base == "vodka" {
            let source = if base == "larpcity" {
                dirs::data_local_dir().map(|d| d.join("larp").join("data"))
            } else {
                dirs::data_local_dir().map(|d| d.join("vodka"))
            };
            if let Some(src) = source {
                if src.exists() {
                    let dest = profile.path.join("data");
                    let _ = copy_dir_recursive(&src, &dest);
                }
            }
        }
    }

    Ok(profile)
}

fn copy_dir_recursive(src: &std::path::Path, dest: &std::path::Path) -> std::io::Result<()> {
    std::fs::create_dir_all(dest)?;
    for entry in std::fs::read_dir(src)? {
        let entry = entry?;
        let path = entry.path();
        let target = dest.join(entry.file_name());
        if path.is_dir() {
            copy_dir_recursive(&path, &target)?;
        } else if path.is_file() {
            std::fs::copy(&path, &target)?;
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn load_profile(
    state: State<'_, LauncherState>,
    name: String,
) -> Result<(), String> {
    let name = validate_name(&name)?;
    let profiles_dir = profiles::get_profiles_dir()
        .await
        .map_err(|e| format!("Failed to get profiles directory: {}", e))?;
    if !profiles_dir.join(&name).exists() {
        return Err(format!("Profile '{}' not found", name));
    }
    profiles::update_profile_last_used(&name)
        .await
        .map_err(|e| format!("Failed to update profile: {}", e))?;
    let mut active = state.active_profile.lock().unwrap();
    *active = Some(name);
    Ok(())
}

#[tauri::command]
pub async fn delete_profile(name: String) -> Result<(), String> {
    let name = validate_name(&name)?;
    let profiles_dir = profiles::get_profiles_dir()
        .await
        .map_err(|e| format!("Failed to get profiles directory: {}", e))?;
    if !profiles_dir.join(&name).exists() {
        return Err(format!("Profile '{}' not found", name));
    }
    profiles::delete_profile(name)
        .await
        .map_err(|e| format!("Failed to delete profile: {}", e))
}
