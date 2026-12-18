//! Clothing item database loaded from `clothing.tsv` (project data, read-only).
//!
//! The TSV spec defines three record kinds:
//!   - `category <joaat> <slug>`   e.g. `category	0x378AD10C	heads`
//!   - `piecetype <joaat> <slug>`   e.g. `piecetype	0x4550F8D5	ankletschain`
//!   - `piece <joaat> <name>`       e.g. `piece	0xDD8489D4	ankletschain_fr1_000`
//!   - `drawable <joaat> <name>`    e.g. `drawable	0xFD3046E1	wrapscuba_fr1_000_regular_ws01_full`
//!
//! All reads are read-only against the project data file; no game files are
//! touched by this module.

use std::collections::BTreeMap;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::commands::settings::config_dir;
use crate::LauncherState;

const CLOTHING_TSV: &str = "clothing.tsv";

/// A canonical clothing item from the TSV spec.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ClothingPiece {
    /// The TSV `joaat` hash (e.g. `0x378AD10C`).
    pub hash: String,
    /// Human-readable slug/name (e.g. `ankletschain`).
    pub slug: String,
    /// Gender marker inferred from the piece name suffix (`fr1`, `mr1`, `fb1`, `mb1`, etc.).
    pub gender: ClothingGender,
}

/// Gender inferred from a piece name suffix.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default, Copy)]
pub enum ClothingGender {
    #[default]
    Unknown,
    Female,
    Male,
}

/// A clothing category (e.g. `heads`, `bodyuppers`, `bodylowers`).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ClothingCategory {
    pub hash: String,
    pub slug: String,
}

/// A piece type (e.g. `bootswork`, `tshirtcrewneck`).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ClothingPieceType {
    pub hash: String,
    pub slug: String,
}

/// The full in-memory clothing database.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ClothingDatabase {
    pub categories: Vec<ClothingCategory>,
    pub piece_types: Vec<ClothingPieceType>,
    pub pieces: Vec<ClothingPiece>,
    /// Index: piece slug -> matching piece.
    pub by_slug: BTreeMap<String, ClothingPiece>,
    /// Index: hash -> piece.
    pub by_hash: BTreeMap<String, ClothingPiece>,
}

/// An item selected by the user for their outfit.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct OutfitItem {
    /// Piece slug.
    pub piece: String,
    /// Variant index within that piece (e.g. `000`, `001`).
    pub variant: String,
    /// Drawable name if resolved (read-only preview info).
    pub drawable: Option<String>,
}

impl ClothingGender {
    pub fn from_suffix(suffix: &str) -> Self {
        match suffix {
            "fr1" | "fb1" | "fo1" | "fc1" | "fi1" | "fk1" | "fl1" => ClothingGender::Female,
            "mr1" | "mb1" | "mo1" | "mc1" | "mi1" | "mk1" | "ml1" => ClothingGender::Male,
            _ => ClothingGender::Unknown,
        }
    }
}

/// Extract the gender suffix from a piece name like `bootswork_fr1_000`.
fn gender_suffix(name: &str) -> Option<&str> {
    let parts: Vec<&str> = name.rsplitn(2, '_').collect();
    if parts.len() == 2 {
        let middle = parts[1];
        // middle is like `fr1_000` -> take first chunk
        let first: Vec<&str> = middle.split('_').collect();
        if let Some(suf) = first.first() {
            if suf.len() == 3 && suf.chars().all(|c| c.is_ascii_alphanumeric()) {
                return Some(*suf);
            }
        }
    }
    None
}

/// Resolve the data directory where `clothing.tsv` lives.
fn clothing_data_dir() -> PathBuf {
    config_dir().join("data")
}

/// Path to the TSV spec file.
pub fn clothing_tsv_path() -> PathBuf {
    clothing_data_dir().join(CLOTHING_TSV)
}

/// Parse the entire TSV into a database. Read-only: only reads the file.
pub fn load_clothing_database() -> Result<ClothingDatabase, String> {
    let path = clothing_tsv_path();
    let content = std::fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read clothing spec {}: {}", path.display(), e))?;

    let mut categories = Vec::new();
    let mut piece_types = Vec::new();
    let mut pieces = Vec::new();

    for line in content.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let mut fields = line.split('\t');
        let kind = fields.next().unwrap_or("");
        match kind {
            "category" => {
                let hash = fields.next().unwrap_or("").trim();
                let slug = fields.next().unwrap_or("").trim();
                if !hash.is_empty() && !slug.is_empty() {
                    categories.push(ClothingCategory {
                        hash: hash.to_string(),
                        slug: slug.to_string(),
                    });
                }
            }
            "piecetype" => {
                let hash = fields.next().unwrap_or("").trim();
                let slug = fields.next().unwrap_or("").trim();
                if !hash.is_empty() && !slug.is_empty() {
                    piece_types.push(ClothingPieceType {
                        hash: hash.to_string(),
                        slug: slug.to_string(),
                    });
                }
            }
            "piece" | "drawable" => {
                let hash = fields.next().unwrap_or("").trim();
                let name = fields.next().unwrap_or("").trim();
                if hash.is_empty() || name.is_empty() {
                    continue;
                }
                let gender = gender_suffix(name)
                    .map(ClothingGender::from_suffix)
                    .unwrap_or_default();
                pieces.push(ClothingPiece {
                    hash: hash.to_string(),
                    slug: name.to_string(),
                    gender,
                });
            }
            _ => {}
        }
    }

    let mut by_slug = BTreeMap::new();
    let mut by_hash = BTreeMap::new();
    for piece in &pieces {
        by_slug.insert(piece.slug.clone(), piece.clone());
        by_hash.insert(piece.hash.clone(), piece.clone());
    }

    Ok(ClothingDatabase {
        categories,
        piece_types,
        pieces,
        by_slug,
        by_hash,
    })
}

fn clothing_db_file() -> PathBuf {
    config_dir().join("clothing_db.json")
}

fn persist_clothing_db(db: &ClothingDatabase) -> Result<(), String> {
    let dir = config_dir();
    std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create config dir: {}", e))?;
    let json = serde_json::to_string_pretty(db).map_err(|e| format!("Failed to serialize db: {}", e))?;
    std::fs::write(clothing_db_file(), json).map_err(|e| format!("Failed to write db: {}", e))
}

/// Load the clothing database, building/caching it from the TSV spec.
#[tauri::command]
pub async fn get_clothing_database() -> Result<ClothingDatabase, String> {
    // Try cached JSON first.
    if let Ok(content) = std::fs::read_to_string(clothing_db_file()) {
        if let Ok(db) = serde_json::from_str::<ClothingDatabase>(&content) {
            return Ok(db);
        }
    }
    let db = load_clothing_database()?;
    let _ = persist_clothing_db(&db);
    Ok(db)
}

/// Look up a single piece by slug.
#[tauri::command]
pub async fn get_clothing_piece(slug: String) -> Result<Option<ClothingPiece>, String> {
    let db = get_clothing_database().await?;
    Ok(db.by_slug.get(&slug).cloned())
}

/// Look up a single piece by hash.
#[tauri::command]
pub async fn get_clothing_piece_by_hash(hash: String) -> Result<Option<ClothingPiece>, String> {
    let db = get_clothing_database().await?;
    Ok(db.by_hash.get(&hash).cloned())
}

/// List all pieces, optionally filtered by gender.
#[tauri::command]
pub async fn list_clothing_pieces(gender: Option<String>) -> Result<Vec<ClothingPiece>, String> {
    let db = get_clothing_database().await?;
    let pieces = db.pieces;
    match gender.as_deref() {
        Some("female") => Ok(pieces.into_iter().filter(|p| p.gender == ClothingGender::Female).collect()),
        Some("male") => Ok(pieces.into_iter().filter(|p| p.gender == ClothingGender::Male).collect()),
        _ => Ok(pieces),
    }
}

/// List categories.
#[tauri::command]
pub async fn list_clothing_categories() -> Result<Vec<ClothingCategory>, String> {
    let db = get_clothing_database().await?;
    Ok(db.categories)
}

/// List piece types.
#[tauri::command]
pub async fn list_clothing_piece_types() -> Result<Vec<ClothingPieceType>, String> {
    let db = get_clothing_database().await?;
    Ok(db.piece_types)
}

/// Validate an outfit item against the database (read-only check).
#[tauri::command]
pub async fn validate_clothing_item(piece: String, variant: String) -> Result<bool, String> {
    let db = get_clothing_database().await?;
    let exists = db.by_slug.contains_key(&piece);
    // Variant is free-form per the spec; just check the piece exists.
    Ok(exists)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn gender_from_suffix() {
        assert_eq!(ClothingGender::from_suffix("fr1"), ClothingGender::Female);
        assert_eq!(ClothingGender::from_suffix("mr1"), ClothingGender::Male);
        assert_eq!(ClothingGender::from_suffix("fb1"), ClothingGender::Female);
        assert_eq!(ClothingGender::from_suffix("mb1"), ClothingGender::Male);
        assert_eq!(ClothingGender::from_suffix("xyz"), ClothingGender::Unknown);
    }
}
