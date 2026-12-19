//! Online character profiles.
//!
//! A character is a named appearance made of clothing/hair items of the
//! game's item database (hash + variant). Profiles are stored in
//! `%APPDATA%\alt-vi-launcher\characters.json`. The active character's items
//! are written into `vimp.ini` (`character_outfit`) at launch so the client
//! dresses the player's ped, and the server persists and broadcasts the
//! resulting outfit between players.

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::commands::settings::config_dir;
use crate::LauncherState;

pub const ALLOWED_SLOTS: [&str; 8] = [
    "hair", "face", "mask", "upper", "lower", "shoes", "accessory", "other",
];

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct CharacterItem {
    /// Body slot label (hair, upper, lower, shoes, ...).
    pub slot: String,
    /// Game item hash as a hex string (`0x...`) or decimal.
    pub hash: String,
    /// Item variant as a hex string (`0x...`) or decimal.
    pub variant: String,
}

impl Default for CharacterItem {
    fn default() -> Self {
        Self {
            slot: "other".to_string(),
            hash: String::new(),
            variant: "0".to_string(),
        }
    }
}

impl CharacterItem {
    pub fn hash_u32(&self) -> Result<u32, String> {
        parse_u32(&self.hash, "hash").and_then(|v| {
            if v == 0 {
                Err("Item hash must not be zero".to_string())
            } else {
                Ok(v)
            }
        })
    }

    pub fn variant_u32(&self) -> Result<u32, String> {
        parse_u32(&self.variant, "variant")
    }
}

pub fn parse_u32(raw: &str, what: &str) -> Result<u32, String> {
    let text = raw.trim();
    if text.is_empty() {
        return Ok(0);
    }
    let parsed = if let Some(hex) = text
        .strip_prefix("0x")
        .or_else(|| text.strip_prefix("0X"))
    {
        u32::from_str_radix(hex, 16)
    } else {
        text.parse::<u32>()
    };
    parsed.map_err(|_| format!("Invalid {}: '{}' (use a 32-bit number, for example 0x1A2B3C4D)", what, text))
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct CharacterProfile {
    pub id: String,
    pub name: String,
    /// "male" or "female"; used for organisation and future presets.
    pub gender: String,
    pub items: Vec<CharacterItem>,
    pub updated_at: u64,
}

impl Default for CharacterProfile {
    fn default() -> Self {
        Self {
            id: String::new(),
            name: String::new(),
            gender: "male".to_string(),
            items: Vec::new(),
            updated_at: 0,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct CharacterStore {
    pub active_id: Option<String>,
    pub characters: Vec<CharacterProfile>,
}

impl CharacterStore {
    pub fn active(&self) -> Option<&CharacterProfile> {
        let id = self.active_id.as_deref()?;
        self.characters.iter().find(|c| c.id == id)
    }
}

pub fn store_file_path() -> std::path::PathBuf {
    config_dir().join("characters.json")
}

fn now_unix() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn new_id() -> String {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("chr-{:x}-{:x}", std::process::id(), nanos)
}

fn default_store() -> CharacterStore {
    let profile = CharacterProfile {
        id: "default".to_string(),
        name: "Default".to_string(),
        gender: "male".to_string(),
        items: Vec::new(),
        updated_at: now_unix(),
    };
    CharacterStore {
        active_id: Some(profile.id.clone()),
        characters: vec![profile],
    }
}

/// Load the character store, creating the default profile on first run.
pub fn load_store() -> CharacterStore {
    let path = store_file_path();
    let mut store = match std::fs::read_to_string(&path) {
        Ok(content) => serde_json::from_str::<CharacterStore>(&content).unwrap_or_else(|e| {
            tracing::warn!("Failed to parse characters file {}: {}", path.display(), e);
            CharacterStore::default()
        }),
        Err(_) => CharacterStore::default(),
    };
    if store.characters.is_empty() {
        store = default_store();
        let _ = persist_store(&store);
    }
    if store.active().is_none() {
        store.active_id = store.characters.first().map(|c| c.id.clone());
    }
    store
}

pub fn persist_store(store: &CharacterStore) -> Result<(), String> {
    let dir = config_dir();
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed to create config directory: {}", e))?;
    let json = serde_json::to_string_pretty(store)
        .map_err(|e| format!("Failed to serialize characters: {}", e))?;
    std::fs::write(store_file_path(), json)
        .map_err(|e| format!("Failed to write characters file: {}", e))
}

pub fn validate_profile(mut profile: CharacterProfile) -> Result<CharacterProfile, String> {
    profile.name = profile.name.trim().to_string();
    if profile.name.is_empty() || profile.name.chars().count() > 32 {
        return Err("Character name must be between 1 and 32 characters".to_string());
    }
    if profile.name.chars().any(|c| c.is_control()) {
        return Err("Character name contains invalid characters".to_string());
    }
    let gender = profile.gender.trim().to_ascii_lowercase();
    profile.gender = match gender.as_str() {
        "female" => "female".to_string(),
        _ => "male".to_string(),
    };
    let mut cleaned = Vec::new();
    for item in profile.items {
        let hash_raw = item.hash.trim();
        if hash_raw.is_empty() {
            continue;
        }
        let slot = item.slot.trim().to_ascii_lowercase();
        let slot = if ALLOWED_SLOTS.contains(&slot.as_str()) {
            slot
        } else {
            "other".to_string()
        };
        let item = CharacterItem {
            slot,
            hash: hash_raw.to_string(),
            variant: item.variant.trim().to_string(),
        };
        // Validate the numbers now so bad values never reach the client config.
        item.hash_u32()?;
        item.variant_u32()?;
        cleaned.push(item);
    }
    if cleaned.len() > 64 {
        return Err("A character can hold at most 64 items".to_string());
    }
    profile.items = cleaned;
    if profile.id.trim().is_empty() {
        profile.id = new_id();
    }
    profile.updated_at = now_unix();
    Ok(profile)
}

/// `hash:variant,hash:variant,...` for the client's `character_outfit` key.
pub fn outfit_string(profile: Option<&CharacterProfile>) -> String {
    let Some(profile) = profile else {
        return String::new();
    };
    profile
        .items
        .iter()
        .filter_map(|item| {
            let hash = item.hash_u32().ok()?;
            let variant = item.variant_u32().unwrap_or(0);
            Some(format!("0x{:08X}:0x{:08X}", hash, variant))
        })
        .collect::<Vec<_>>()
        .join(",")
}

#[tauri::command]
pub async fn get_characters() -> Result<CharacterStore, String> {
    Ok(load_store())
}

#[tauri::command]
pub async fn save_character(profile: CharacterProfile) -> Result<CharacterStore, String> {
    let profile = validate_profile(profile)?;
    let mut store = load_store();
    if let Some(existing) = store.characters.iter_mut().find(|c| c.id == profile.id) {
        *existing = profile.clone();
    } else {
        store.characters.push(profile.clone());
    }
    if store.active_id.is_none() {
        store.active_id = Some(profile.id.clone());
    }
    persist_store(&store)?;
    Ok(store)
}

#[tauri::command]
pub async fn delete_character(id: String) -> Result<CharacterStore, String> {
    let mut store = load_store();
    let before = store.characters.len();
    store.characters.retain(|c| c.id != id);
    if store.characters.len() == before {
        return Err("Character was not found".to_string());
    }
    if store.characters.is_empty() {
        store = default_store();
    }
    if store.active().is_none() {
        store.active_id = store.characters.first().map(|c| c.id.clone());
    }
    persist_store(&store)?;
    Ok(store)
}

#[tauri::command]
pub async fn set_active_character(
    state: State<'_, LauncherState>,
    id: String,
) -> Result<CharacterStore, String> {
    let mut store = load_store();
    if !store.characters.iter().any(|c| c.id == id) {
        return Err("Character was not found".to_string());
    }
    store.active_id = Some(id);
    persist_store(&store)?;
    // Keep the launcher's character name in sync with the active profile.
    {
        let mut settings = state.settings.lock().unwrap().clone();
        if let Some(active) = store.active() {
            settings.character_name = Some(active.name.clone());
            if let Err(e) = crate::commands::settings::persist_settings(&settings) {
                tracing::warn!("Failed to persist character name: {}", e);
            }
            *state.settings.lock().unwrap() = settings;
        }
    }
    Ok(store)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_hash_and_variant() {
        assert_eq!(parse_u32("0x1A2B", "hash").unwrap(), 0x1A2B);
        assert_eq!(parse_u32("42", "hash").unwrap(), 42);
        assert_eq!(parse_u32("", "hash").unwrap(), 0);
        assert!(parse_u32("zzz", "hash").is_err());
    }

    #[test]
    fn outfit_string_formats_items() {
        let profile = CharacterProfile {
            id: "a".into(),
            name: "A".into(),
            gender: "male".into(),
            items: vec![
                CharacterItem { slot: "upper".into(), hash: "0x10".into(), variant: "0x2".into() },
                CharacterItem { slot: "lower".into(), hash: "0X20".into(), variant: "".into() },
            ],
            updated_at: 0,
        };
        let validated = validate_profile(profile).unwrap();
        assert_eq!(outfit_string(Some(&validated)), "0x00000010:0x00000002,0x00000020:0x00000000");
    }

    #[test]
    fn rejects_zero_hash() {
        let profile = CharacterProfile {
            id: "a".into(),
            name: "A".into(),
            gender: "male".into(),
            items: vec![CharacterItem { slot: "upper".into(), hash: "0".into(), variant: "0".into() }],
            updated_at: 0,
        };
        assert!(validate_profile(profile).is_err());
    }
}
