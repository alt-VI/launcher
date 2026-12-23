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
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use flate2::Compression;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter, State};

use crate::commands::settings::config_dir;
use crate::LauncherState;

const CLOTHING_TSV: &str = "clothing.tsv";
/// Embedded read-only copy of the clothing spec shipped with the launcher.
/// Used as a fallback so a fresh install can always browse clothing without
/// ever reading or writing the game's own files.
const EMBEDDED_CLOTHING_TSV: &str = include_str!("../../data/clothing.tsv");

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

/// Path to the optional external TSV spec file (read-only).
pub fn clothing_tsv_path() -> PathBuf {
    clothing_data_dir().join(CLOTHING_TSV)
}

/// Parse the TSV content into a database. Pure read-only parsing.
fn parse_clothing_tsv(content: &str) -> Result<ClothingDatabase, String> {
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

/// Load the clothing database. Prefers a read-only external `clothing.tsv`
/// when present, otherwise uses the embedded read-only spec. Never touches
/// game installation files.
pub fn load_clothing_database() -> Result<ClothingDatabase, String> {
    let path = clothing_tsv_path();
    let content = if path.is_file() {
        std::fs::read_to_string(&path).unwrap_or_else(|_| EMBEDDED_CLOTHING_TSV.to_string())
    } else {
        EMBEDDED_CLOTHING_TSV.to_string()
    };
    parse_clothing_tsv(&content)
}

fn clothing_db_file() -> PathBuf {
    config_dir().join("clothing_db.json.gz")
}

fn legacy_clothing_db_file() -> PathBuf {
    config_dir().join("clothing_db.json")
}

fn persist_clothing_db(db: &ClothingDatabase) -> Result<(), String> {
    let dir = config_dir();
    std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create config dir: {}", e))?;
    let json = serde_json::to_vec(db).map_err(|e| format!("Failed to serialize db: {}", e))?;
    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder
        .write_all(&json)
        .map_err(|e| format!("Failed to compress db: {}", e))?;
    let compressed = encoder
        .finish()
        .map_err(|e| format!("Failed to finish db compression: {}", e))?;
    let path = clothing_db_file();
    let tmp = dir.join("clothing_db.json.gz.tmp");
    std::fs::write(&tmp, compressed).map_err(|e| format!("Failed to write db: {}", e))?;
    std::fs::rename(&tmp, &path).map_err(|e| format!("Failed to move db into place: {}", e))
}

fn read_cached_clothing_db() -> Option<ClothingDatabase> {
    if let Ok(bytes) = std::fs::read(clothing_db_file()) {
        let mut decoder = GzDecoder::new(&bytes[..]);
        let mut json = Vec::new();
        if decoder.read_to_end(&mut json).is_ok() {
            if let Ok(db) = serde_json::from_slice::<ClothingDatabase>(&json) {
                return Some(db);
            }
        }
    }
    // Backwards-compatible fallback for older uncompressed caches.
    if let Ok(content) = std::fs::read_to_string(legacy_clothing_db_file()) {
        if let Ok(db) = serde_json::from_str::<ClothingDatabase>(&content) {
            let _ = persist_clothing_db(&db);
            let _ = std::fs::remove_file(legacy_clothing_db_file());
            return Some(db);
        }
    }
    None
}

/// Load the clothing database, building/caching it from the read-only TSV
/// spec. The JSON cache is gzip-compressed in the launcher's config folder.
#[tauri::command]
pub async fn get_clothing_database() -> Result<ClothingDatabase, String> {
    if let Some(db) = read_cached_clothing_db() {
        return Ok(db);
    }
    let db = load_clothing_database()?;
    let _ = persist_clothing_db(&db);
    Ok(db)
}

/// Launcher-owned, compressed cache for on-demand outfit preview data.
/// Nothing here ever reads from or writes to the game installation; only the
/// selected outfit metadata is staged here to keep disk use tiny.
fn clothing_cache_dir() -> PathBuf {
    dirs::data_local_dir()
        .unwrap_or_default()
        .join("alt-vi")
        .join("cache")
        .join("clothing")
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct ClothingCacheRequest {
    pub piece: String,
    pub variant: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct ClothingPreviewItem {
    pub piece: String,
    pub hash: String,
    pub variant: String,
    pub gender: String,
    pub slot: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct ClothingCacheStatus {
    pub path: String,
    pub entries: u64,
    pub total_compressed_bytes: u64,
    pub game_files_read_only: bool,
    pub game_files_modified: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct OutfitCacheResult {
    pub path: String,
    pub items: u64,
    pub compressed_bytes: u64,
    pub uncompressed_bytes: u64,
    pub cache_entries: u64,
    pub already_cached: bool,
    pub game_files_modified: bool,
}

#[derive(Serialize, Clone, Debug)]
struct ClothingProgress {
    percent: f64,
    message: String,
    stage: String,
}

fn sanitize_piece_slug(slug: &str) -> Result<&str, String> {
    let trimmed = slug.trim();
    if trimmed.is_empty()
        || trimmed.len() > 160
        || !trimmed
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
    {
        return Err(format!("Invalid clothing item identifier: '{}'", slug));
    }
    Ok(trimmed)
}

fn sanitize_variant(variant: &str) -> String {
    let trimmed = variant.trim();
    if trimmed.len() <= 16
        && trimmed
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == 'x' || c == 'X' || c == '_' || c == '-')
    {
        trimmed.to_string()
    } else {
        "0".to_string()
    }
}

fn clothing_slot_for(piece: &str) -> String {
    let lower = piece.to_ascii_lowercase();
    if lower.starts_with("hat")
        || lower.starts_with("hair")
        || lower.starts_with("helmet")
        || lower.starts_with("bandana")
        || lower.starts_with("cap")
    {
        "hair".to_string()
    } else if lower.starts_with("mask")
        || lower.starts_with("glasses")
        || lower.starts_with("shades")
        || lower.starts_with("goggles")
    {
        "mask".to_string()
    } else if lower.starts_with("pants")
        || lower.starts_with("shorts")
        || lower.starts_with("skirt")
        || lower.starts_with("dress")
        || lower.starts_with("bodylower")
    {
        "lower".to_string()
    } else if lower.starts_with("shoe")
        || lower.starts_with("boot")
        || lower.starts_with("sneaker")
        || lower.starts_with("sandal")
    {
        "shoes".to_string()
    } else if lower.starts_with("tshirt")
        || lower.starts_with("shirt")
        || lower.starts_with("jacket")
        || lower.starts_with("hoodie")
        || lower.starts_with("sweater")
        || lower.starts_with("vest")
        || lower.starts_with("bodyupper")
    {
        "upper".to_string()
    } else {
        "other".to_string()
    }
}

fn clothing_gender_label(gender: &ClothingGender) -> String {
    match gender {
        ClothingGender::Female => "female".to_string(),
        ClothingGender::Male => "male".to_string(),
        ClothingGender::Unknown => "unknown".to_string(),
    }
}

fn emit_clothing_progress(app: &AppHandle, percent: f64, message: &str, stage: &str) {
    let _ = app.emit(
        "clothing-progress",
        ClothingProgress {
            percent: percent.clamp(0.0, 100.0),
            message: message.to_string(),
            stage: stage.to_string(),
        },
    );
}

fn clothing_cache_entries() -> (u64, u64) {
    let dir = clothing_cache_dir();
    let mut entries = 0u64;
    let mut bytes = 0u64;
    if let Ok(read_dir) = std::fs::read_dir(&dir) {
        for entry in read_dir.flatten() {
            let path = entry.path();
            if path.extension().and_then(|e| e.to_str()) == Some("gz") {
                if let Ok(meta) = entry.metadata() {
                    entries += 1;
                    bytes += meta.len();
                }
            }
        }
    }
    (entries, bytes)
}

/// Keep the on-demand cache bounded: retain only the most recent entries.
fn prune_clothing_cache(keep: usize) {
    let dir = clothing_cache_dir();
    let Ok(read_dir) = std::fs::read_dir(&dir) else {
        return;
    };
    let mut files: Vec<(std::time::SystemTime, PathBuf)> = read_dir
        .flatten()
        .filter(|entry| entry.path().extension().and_then(|e| e.to_str()) == Some("gz"))
        .filter_map(|entry| {
            let modified = entry.metadata().ok()?.modified().ok()?;
            Some((modified, entry.path()))
        })
        .collect();
    if files.len() <= keep {
        return;
    }
    files.sort_by(|a, b| b.0.cmp(&a.0));
    for (_, path) in files.into_iter().skip(keep) {
        let _ = std::fs::remove_file(path);
    }
}

#[tauri::command]
pub async fn get_clothing_cache_status() -> Result<ClothingCacheStatus, String> {
    let (entries, bytes) = clothing_cache_entries();
    Ok(ClothingCacheStatus {
        path: clothing_cache_dir().to_string_lossy().to_string(),
        entries,
        total_compressed_bytes: bytes,
        game_files_read_only: true,
        game_files_modified: false,
    })
}

/// Prepare the compressed preview cache for only the user's selected outfit
/// items. Emits `clothing-progress` events (0-100%) while validating pieces
/// and compressing the selected items into the launcher's own cache folder.
///
/// Safety guarantees:
/// - Reads only the launcher's read-only clothing spec/database.
/// - Writes only inside `%LOCALAPPDATA%/alt-vi/cache/clothing/`.
/// - Original and game installation files are never opened for writing.
/// - Stores only the selected pieces, gzip-compressed, and prunes old entries.
#[tauri::command]
pub async fn prepare_clothing_outfit_cache(
    app: AppHandle,
    items: Vec<ClothingCacheRequest>,
) -> Result<OutfitCacheResult, String> {
    if items.len() > 64 {
        return Err("An outfit can hold at most 64 clothing items".to_string());
    }
    let dir = clothing_cache_dir();
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed to create clothing cache directory {}: {}", dir.display(), e))?;

    emit_clothing_progress(&app, 5.0, "Preparing selected outfit...", "start");
    let db = match read_cached_clothing_db() {
        Some(db) => db,
        None => {
            let db = load_clothing_database()?;
            let _ = persist_clothing_db(&db);
            db
        }
    };
    tokio::task::yield_now().await;

    let mut preview_items = Vec::with_capacity(items.len());
    for (index, request) in items.iter().enumerate() {
        let piece = sanitize_piece_slug(&request.piece)?;
        let entry = db
            .by_slug
            .get(piece)
            .or_else(|| db.by_hash.get(piece.trim()))
            .ok_or_else(|| format!("Unknown clothing item '{}'", piece))?;
        let variant = sanitize_variant(&request.variant);
        preview_items.push(ClothingPreviewItem {
            piece: entry.slug.clone(),
            hash: entry.hash.clone(),
            variant,
            gender: clothing_gender_label(&entry.gender),
            slot: clothing_slot_for(&entry.slug),
        });
        let pct = 10.0 + ((index + 1) as f64 / items.len().max(1) as f64) * 55.0;
        emit_clothing_progress(
            &app,
            pct,
            &format!("Prepared {} / {} selected item(s)...", index + 1, items.len()),
            "validate",
        );
        tokio::task::yield_now().await;
    }

    emit_clothing_progress(&app, 72.0, "Compressing on-demand preview cache...", "compress");
    tokio::task::yield_now().await;

    let manifest = serde_json::json!({
        "version": 1,
        "read_only_source": true,
        "game_files_modified": false,
        "items": preview_items,
    });
    let uncompressed = serde_json::to_vec(&manifest)
        .map_err(|e| format!("Failed to serialize outfit cache: {}", e))?;
    let mut encoder = GzEncoder::new(Vec::new(), Compression::best());
    encoder
        .write_all(&uncompressed)
        .map_err(|e| format!("Failed to compress outfit cache: {}", e))?;
    let compressed = encoder
        .finish()
        .map_err(|e| format!("Failed to finish outfit cache compression: {}", e))?;

    let digest = Sha256::digest(&uncompressed);
    let short = hex::encode(&digest[..8]);
    let target = dir.join(format!("preview-{}.json.gz", short));
    let already_cached = target.is_file()
        && std::fs::metadata(&target)
            .map(|m| m.len() as usize == compressed.len())
            .unwrap_or(false);
    if !already_cached {
        let tmp = dir.join(format!("preview-{}.json.gz.tmp", short));
        std::fs::write(&tmp, &compressed)
            .map_err(|e| format!("Failed to write outfit cache: {}", e))?;
        std::fs::rename(&tmp, &target)
            .map_err(|e| format!("Failed to move outfit cache into place: {}", e))?;
    }
    prune_clothing_cache(24);
    let (entries, _) = clothing_cache_entries();

    emit_clothing_progress(&app, 90.0, "Finalizing compressed cache...", "finalize");
    tokio::task::yield_now().await;
    emit_clothing_progress(&app, 100.0, "Outfit preview cache ready.", "complete");

    Ok(OutfitCacheResult {
        path: target.to_string_lossy().to_string(),
        items: preview_items.len() as u64,
        compressed_bytes: compressed.len() as u64,
        uncompressed_bytes: uncompressed.len() as u64,
        cache_entries: entries,
        already_cached,
        game_files_modified: false,
    })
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
