//! Save import/export and backup commands

use std::fs::File;
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use walkdir::WalkDir;
use zip::write::FileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

fn alt_root() -> PathBuf {
    dirs::data_local_dir()
        .unwrap_or_default()
        .join("alt-vi")
}

fn saves_import_dir() -> PathBuf {
    alt_root().join("data").join("saves")
}

fn backups_dir() -> PathBuf {
    alt_root().join("backups")
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct BackupInfo {
    pub name: String,
    pub created: String,
    pub size: u64,
}

fn resolve_save_source(source: &str, custom_path: Option<&str>) -> Result<PathBuf, String> {
    match source {
        "custom" => {
            let p = custom_path
                .ok_or_else(|| "Custom save folder was not provided".to_string())?;
            let path = PathBuf::from(p);
            if path.is_dir() {
                Ok(path)
            } else {
                Err(format!("Save folder not found: {}", p))
            }
        }
        "larpcity" => {
            let local = dirs::data_local_dir().unwrap_or_default();
            let candidates = [
                local.join("LarpCity"),
                local.join("larpcity"),
                local.join("larp").join("data"),
            ];
            candidates
                .into_iter()
                .find(|p| p.is_dir())
                .ok_or_else(|| "No LarpCity save folder found on this PC".to_string())
        }
        "legacy" | "vodka" => {
            let local = dirs::data_local_dir().unwrap_or_default();
            let candidates = [
                local.join("vodka"),
                local.join("VODKA"),
                local.join("larp").join("data"),
            ];
            candidates
                .into_iter()
                .find(|p| p.is_dir())
                .ok_or_else(|| "No legacy launcher save folder found on this PC".to_string())
        }
        other => Err(format!("Unknown save source: {}", other)),
    }
}

fn copy_dir_files(src: &Path, dest: &Path) -> io::Result<u32> {
    std::fs::create_dir_all(dest)?;
    let mut copied = 0u32;
    for entry in WalkDir::new(src).into_iter().filter_map(|e| e.ok()) {
        if !entry.file_type().is_file() {
            continue;
        }
        let rel = match entry.path().strip_prefix(src) {
            Ok(r) => r,
            Err(_) => continue,
        };
        let target = dest.join(rel);
        if let Some(parent) = target.parent() {
            std::fs::create_dir_all(parent)?;
        }
        std::fs::copy(entry.path(), &target)?;
        copied += 1;
    }
    Ok(copied)
}

#[tauri::command]
pub async fn import_saves(source: String, path: Option<String>) -> Result<u32, String> {
    let src = resolve_save_source(&source, path.as_deref())?;
    let dest = saves_import_dir().join(&source);
    copy_dir_files(&src, &dest).map_err(|e| format!("Failed to import saves: {}", e))
}

#[tauri::command]
pub async fn create_save_backup() -> Result<String, String> {
    let root = alt_root();
    let backups = backups_dir();
    std::fs::create_dir_all(&backups).map_err(|e| format!("Failed to create backups folder: {}", e))?;

    let name = format!("backup-{}.zip", chrono::Local::now().format("%Y%m%d-%H%M%S"));
    let backup_path = backups.join(&name);
    let file = File::create(&backup_path).map_err(|e| format!("Failed to create backup: {}", e))?;
    let mut zip = ZipWriter::new(file);
    let options = FileOptions::default().compression_method(CompressionMethod::Deflated);

    let mut added_any = false;
    for sub in ["data", "profiles"] {
        let dir = root.join(sub);
        if !dir.is_dir() {
            continue;
        }
        for entry in WalkDir::new(&dir).into_iter().filter_map(|e| e.ok()) {
            if !entry.file_type().is_file() {
                continue;
            }
            let rel = match entry.path().strip_prefix(&root) {
                Ok(r) => r,
                Err(_) => continue,
            };
            let rel_str = rel.to_string_lossy().replace('\\', "/");
            zip.start_file(rel_str, options)
                .map_err(|e| format!("Failed to write backup: {}", e))?;
            let mut f = File::open(entry.path())
                .map_err(|e| format!("Failed to read file for backup: {}", e))?;
            let mut buf = Vec::new();
            f.read_to_end(&mut buf)
                .map_err(|e| format!("Failed to read file for backup: {}", e))?;
            zip.write_all(&buf)
                .map_err(|e| format!("Failed to write backup: {}", e))?;
            added_any = true;
        }
    }

    // Ensure the archive is valid even when no saves exist yet.
    if !added_any {
        zip.start_file("README.txt", options)
            .map_err(|e| format!("Failed to write backup: {}", e))?;
        zip.write_all(b"alt-VI Launcher backup (no save data found at creation time)\n")
            .map_err(|e| format!("Failed to write backup: {}", e))?;
    }

    zip.finish()
        .map_err(|e| format!("Failed to finalize backup: {}", e))?;
    Ok(name)
}

#[tauri::command]
pub async fn list_backups() -> Result<Vec<BackupInfo>, String> {
    let dir = backups_dir();
    if !dir.exists() {
        return Ok(Vec::new());
    }

    let mut backups = Vec::new();
    let entries = std::fs::read_dir(&dir).map_err(|e| format!("Failed to read backups: {}", e))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("zip") {
            continue;
        }
        let metadata = match entry.metadata() {
            Ok(m) => m,
            Err(_) => continue,
        };
        let created = metadata
            .modified()
            .ok()
            .map(|t| chrono::DateTime::<chrono::Utc>::from(t).to_rfc3339())
            .unwrap_or_default();
        let name = path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();
        backups.push(BackupInfo {
            name,
            created,
            size: metadata.len(),
        });
    }
    backups.sort_by(|a, b| b.created.cmp(&a.created));
    Ok(backups)
}

#[tauri::command]
pub async fn restore_backup(name: String) -> Result<(), String> {
    if name.contains('/') || name.contains('\\') || name.contains("..") || !name.ends_with(".zip") {
        return Err("Invalid backup name".to_string());
    }
    let backup_path = backups_dir().join(&name);
    if !backup_path.exists() {
        return Err(format!("Backup not found: {}", name));
    }
    let root = alt_root();
    let file = File::open(&backup_path).map_err(|e| format!("Failed to open backup: {}", e))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("Invalid backup archive: {}", e))?;

    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("Failed to read backup entry: {}", e))?;
        let Some(rel) = entry.enclosed_name() else {
            continue;
        };
        let out_path = root.join(&rel);
        if entry.is_dir() {
            std::fs::create_dir_all(&out_path)
                .map_err(|e| format!("Failed to restore backup: {}", e))?;
        } else {
            if let Some(parent) = out_path.parent() {
                std::fs::create_dir_all(parent)
                    .map_err(|e| format!("Failed to restore backup: {}", e))?;
            }
            let mut out = File::create(&out_path)
                .map_err(|e| format!("Failed to restore backup: {}", e))?;
            io::copy(&mut entry, &mut out)
                .map_err(|e| format!("Failed to restore backup: {}", e))?;
        }
    }
    Ok(())
}
