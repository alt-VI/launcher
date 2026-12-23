//! Bundled runtime resolution.
//!
//! alt-VI ships its compatibility layer (VODKA) and multiplayer components
//! (VI:MP client files and SixM) with the launcher. Everything here looks for
//! those files inside the launcher's own bundle before falling back to
//! well-known locations on the machine, so the UI never has to ask the user to
//! "install VODKA" or "add the VI:MP directory".

use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};

use serde::Serialize;
use sha2::{Digest, Sha256};

/// The runtime payload embedded into the launcher executable at compile time.
/// Produced by `scripts/build-runtime-bundle.ps1`. Contains the VODKA runtime,
/// the alt:VI connection mod, the SixM component, the dedicated server and all
/// `get-runtimes` scripts.
pub const RUNTIME_ARCHIVE: &[u8] =
    include_bytes!(concat!(env!("CARGO_MANIFEST_DIR"), "/../runtime/alt-vi-runtime.zip"));

/// Per-user directory where the embedded payload is extracted on first run.
pub fn runtime_root() -> PathBuf {
    dirs::data_local_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("alt-vi")
        .join("runtime")
}

/// Content hash of the embedded runtime archive; also used as the extraction stamp.
pub fn runtime_archive_hash() -> String {
    let digest = Sha256::digest(RUNTIME_ARCHIVE);
    hex::encode(digest)
}

/// Paths of the extracted runtime layout. Every path is created by
/// [`ensure_runtime_layout`] so the rest of the launcher never has to guess.
#[derive(Clone, Debug, Serialize)]
pub struct RuntimeLayout {
    pub root: PathBuf,
    pub vodka_dir: PathBuf,
    pub vimp_dir: PathBuf,
    pub sixm_dir: PathBuf,
    pub server_dir: PathBuf,
    pub scripts_dir: PathBuf,
    pub brand_dir: PathBuf,
    pub masterlist_file: PathBuf,
    pub runtimes_script: PathBuf,
    /// Per-user data directories created silently on startup.
    pub config_dir: PathBuf,
    pub data_dir: PathBuf,
    pub cache_dir: PathBuf,
    pub logs_dir: PathBuf,
    pub profiles_dir: PathBuf,
    pub saves_dir: PathBuf,
    pub mods_dir: PathBuf,
    pub characters_dir: PathBuf,
    pub archive_hash: String,
    pub extracted_now: bool,
}

impl RuntimeLayout {
    pub fn vodka_exe(&self) -> PathBuf {
        self.vodka_dir.join("vodka.exe")
    }
    pub fn get_runtimes_script(&self) -> PathBuf {
        self.runtimes_script.clone()
    }
    pub fn vimp_asi(&self) -> PathBuf {
        self.vimp_dir.join("vimp.asi")
    }
}

/// Extract the embedded runtime payload into `%LOCALAPPDATA%\alt-vi\runtime`
/// and create the full directory layout. Idempotent: extraction is skipped
/// when the on-disk stamp matches the embedded archive hash. Called silently on
/// startup, so the first run is zero-configuration for the user.
pub fn ensure_runtime_layout() -> Result<RuntimeLayout, String> {
    let root = runtime_root();
    std::fs::create_dir_all(&root)
        .map_err(|e| format!("Failed to create runtime directory {}: {}", root.display(), e))?;

    let hash = runtime_archive_hash();
    let stamp_file = root.join(".bundle-stamp");
    let on_disk = std::fs::read_to_string(&stamp_file).unwrap_or_default();
    let mut extracted_now = false;

    if on_disk.trim() != hash {
        extract_archive(&root)?;
        std::fs::write(&stamp_file, &hash)
            .map_err(|e| format!("Failed to write runtime stamp: {}", e))?;
        extracted_now = true;
    }

    for sub in [
        "vodka",
        "vodka/mods",
        "vodka/scripts",
        "vodka/runtimes",
        "vimp",
        "sixm",
        "server",
        "scripts",
        "brand",
        "masterlist",
    ] {
        let dir = root.join(sub);
        std::fs::create_dir_all(&dir)
            .map_err(|e| format!("Failed to create {}: {}", dir.display(), e))?;
    }

    // Keep the canonical copy of the get-runtimes script beside vodka.exe too,
    // because VODKA's own tooling expects `vodka/scripts/get-runtimes.ps1`.
    let scripts_dir = root.join("scripts");
    let runtimes_script = scripts_dir.join("get-runtimes.ps1");
    let vodka_script = root.join("vodka").join("scripts").join("get-runtimes.ps1");
    if runtimes_script.is_file() && !vodka_script.is_file() {
        let _ = std::fs::copy(&runtimes_script, &vodka_script);
    }

    // Zero-configuration app directories: everything the launcher, the game
    // profile and the dedicated server write is created up front so a fresh
    // machine never fails on a missing folder.
    let local = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from("."));
    let app_root = local.join("alt-vi");
    let config_dir = crate::commands::settings::config_dir();
    let mut required_dirs = vec![
        app_root.clone(),
        app_root.join("logs"),
        app_root.join("cache"),
        app_root.join("data"),
        app_root.join("profiles"),
        app_root.join("profiles").join("default"),
        app_root.join("profiles").join("default").join("data"),
        app_root.join("profiles").join("default").join("cache"),
        app_root.join("saves"),
        app_root.join("saves").join("backups"),
        app_root.join("mods"),
        app_root.join("mods").join("scripts"),
        app_root.join("characters"),
        app_root.join("server"),
        app_root.join("server").join("resources"),
        root.join("vodka").join("runtimes"),
        config_dir.clone(),
        config_dir.join("profiles"),
        config_dir.join("characters"),
    ];
    if let Some(cache) = dirs::cache_dir() {
        required_dirs.push(cache.join("alt-vi").join("cache"));
    }
    for dir in required_dirs {
        if let Err(e) = std::fs::create_dir_all(&dir) {
            tracing::warn!("Failed to create directory {}: {}", dir.display(), e);
        }
    }

    // Seed the persisted stores so first-run settings/characters/servers exist.
    let _ = crate::commands::characters::load_store();
    let _ = crate::commands::vimp::load_server_store();

    let layout = RuntimeLayout {
        vodka_dir: root.join("vodka"),
        vimp_dir: root.join("vimp"),
        sixm_dir: root.join("sixm"),
        server_dir: root.join("server"),
        scripts_dir,
        brand_dir: root.join("brand"),
        masterlist_file: root.join("masterlist").join("servers.json"),
        runtimes_script,
        config_dir: config_dir.clone(),
        data_dir: app_root.join("data"),
        cache_dir: app_root.join("cache"),
        logs_dir: app_root.join("logs"),
        profiles_dir: app_root.join("profiles"),
        saves_dir: app_root.join("saves"),
        mods_dir: app_root.join("mods"),
        characters_dir: app_root.join("characters"),
        root,
        archive_hash: hash,
        extracted_now,
    };

    // Record the resolved layout so support/diagnostics can inspect it.
    if let Ok(json) = serde_json::to_string_pretty(&layout) {
        let _ = std::fs::write(layout.root.join("runtime.json"), json);
    }

    Ok(layout)
}

fn sanitize_entry_path(name: &str) -> Option<PathBuf> {
    let mut out = PathBuf::new();
    for part in name.split(|c| c == '/' || c == '\\') {
        if part.is_empty() || part == "." {
            continue;
        }
        if part == ".." || part.contains(':') {
            return None;
        }
        out.push(part);
    }
    if out.as_os_str().is_empty() {
        None
    } else {
        Some(out)
    }
}

fn extract_archive(dest: &Path) -> Result<(), String> {
    let reader = Cursor::new(RUNTIME_ARCHIVE);
    let mut archive = zip::ZipArchive::new(reader)
        .map_err(|e| format!("Embedded runtime archive is invalid: {}", e))?;

    for i in 0..archive.len() {
        let mut file = archive
            .by_index(i)
            .map_err(|e| format!("Failed to read runtime archive entry {}: {}", i, e))?;
        let name = file.name().to_string();
        let is_dir = name.ends_with('/') || name.ends_with('\\');
        let Some(rel) = sanitize_entry_path(&name) else {
            continue;
        };
        let out = dest.join(&rel);
        if is_dir {
            std::fs::create_dir_all(&out)
                .map_err(|e| format!("Failed to create {}: {}", out.display(), e))?;
            continue;
        }
        if let Some(parent) = out.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create {}: {}", parent.display(), e))?;
        }
        let mut buf = Vec::with_capacity(file.size() as usize);
        file.read_to_end(&mut buf)
            .map_err(|e| format!("Failed to read {} from archive: {}", file.name(), e))?;
        std::fs::write(&out, &buf)
            .map_err(|e| format!("Failed to extract {}: {}", out.display(), e))?;
    }
    Ok(())
}

/// Directories where bundled resources can live, in priority order.
pub fn bundle_roots() -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    let mut push_unique = |dirs: &mut Vec<PathBuf>, p: PathBuf| {
        if !dirs.iter().any(|d| d == &p) {
            dirs.push(p);
        }
    };

    // Extracted self-contained runtime comes first: it is what the standalone
    // exe provisions on first run.
    let rt = runtime_root();
    push_unique(&mut dirs, rt.join("vodka"));
    push_unique(&mut dirs, rt.join("vimp"));
    push_unique(&mut dirs, rt.join("sixm"));
    push_unique(&mut dirs, rt.join("server"));
    push_unique(&mut dirs, rt.clone());

    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            // Tauri v2 places `resources/*` beside the binary on Windows.
            push_unique(&mut dirs, exe_dir.to_path_buf());
            push_unique(&mut dirs, exe_dir.join("resources"));
            push_unique(&mut dirs, exe_dir.join("Resources"));
            push_unique(&mut dirs, exe_dir.join("vodka"));
            push_unique(&mut dirs, exe_dir.join("vimp"));
            push_unique(&mut dirs, exe_dir.join("sixm"));
            push_unique(&mut dirs, exe_dir.join("resources").join("vodka"));
            push_unique(&mut dirs, exe_dir.join("resources").join("vimp"));
            push_unique(&mut dirs, exe_dir.join("resources").join("sixm"));
            push_unique(&mut dirs, exe_dir.join("resources").join("bin"));
            // Development builds (target/debug or target/release inside src-tauri).
            if let Some(parent) = exe_dir.parent() {
                if let Some(workspace) = parent.parent() {
                    push_unique(&mut dirs, workspace.join("resources"));
                    push_unique(&mut dirs, workspace.join("resources").join("vodka"));
                    push_unique(&mut dirs, workspace.join("resources").join("vimp"));
                    push_unique(&mut dirs, workspace.join("resources").join("sixm"));
                    push_unique(&mut dirs, workspace.join("vodka").join("target").join("release"));
                    push_unique(&mut dirs, workspace.join("..").join("vodka-src").join("target").join("release"));
                }
            }
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        push_unique(&mut dirs, cwd.clone());
        push_unique(&mut dirs, cwd.join("resources"));
        push_unique(&mut dirs, cwd.join("resources").join("vodka"));
        push_unique(&mut dirs, cwd.join("resources").join("vimp"));
        push_unique(&mut dirs, cwd.join("resources").join("sixm"));
    }
    dirs
}

fn exe_in(dir: &Path, names: &[&str]) -> Option<PathBuf> {
    names
        .iter()
        .map(|n| dir.join(n))
        .find(|p| p.is_file())
}

/// Resolve the directory containing `vodka.exe`.
///
/// Priority: explicit setting/env override, bundled resources, then common
/// system install locations. Returns the folder that holds `vodka.exe`.
pub fn resolve_vodka_dir(
    configured: Option<&str>,
    game_install_path: Option<&str>,
) -> Option<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    let mut seen = |candidates: &mut Vec<PathBuf>, p: PathBuf| {
        if !candidates.iter().any(|c| c == &p) {
            candidates.push(p);
        }
    };

    if let Some(cfg) = configured {
        let p = PathBuf::from(cfg);
        if !p.as_os_str().is_empty() {
            seen(&mut candidates, p.clone());
            // The setting may point directly at vodka.exe.
            if let Some(parent) = p.parent() {
                seen(&mut candidates, parent.to_path_buf());
            }
        }
    }
    for var in ["ALT_VI_VODKA_DIR", "ALT_VI_VODKA_PATH", "VODKA_PATH", "VIMP_LARP"] {
        if let Ok(value) = std::env::var(var) {
            let value = value.trim();
            if !value.is_empty() {
                let p = PathBuf::from(value);
                seen(&mut candidates, p.clone());
                if let Some(parent) = p.parent() {
                    seen(&mut candidates, parent.to_path_buf());
                }
            }
        }
    }

    // Bundled runtime first: that is what "included in the launcher" means.
    for root in bundle_roots() {
        seen(&mut candidates, root.clone());
        seen(&mut candidates, root.join("vodka"));
        seen(&mut candidates, root.join("bin"));
    }

    // Existing locations (portable VODKA releases, prior installs).
    for root in bundle_roots() {
        if let Some(plugins) = root.parent() {
            seen(&mut candidates, plugins.join("vodka"));
            seen(&mut candidates, plugins.join("VODKA"));
        }
    }
    if let Some(local) = dirs::data_local_dir() {
        for sub in ["VODKA", "vodka", "larp", "Programs/VODKA"] {
            seen(&mut candidates, local.join(sub));
        }
        seen(&mut candidates, local.join("larp").join("vodka"));
    }
    if let Some(data) = dirs::data_dir() {
        seen(&mut candidates, data.join("VODKA"));
    }
    for pf in [r"C:\Program Files\VODKA", r"C:\Program Files\VODKA Launcher", r"C:\VODKA", r"C:\vodka"] {
        seen(&mut candidates, PathBuf::from(pf));
    }
    if let Some(game_path) = game_install_path {
        if let Some(parent) = Path::new(game_path).parent() {
            seen(&mut candidates, parent.join("VODKA"));
            seen(&mut candidates, parent.join("vodka"));
        }
    }

    candidates.into_iter().find_map(|candidate| {
        if candidate.join("vodka.exe").is_file() {
            Some(candidate)
        } else if candidate
            .file_name()
            .map(|n| n.eq_ignore_ascii_case("vodka.exe"))
            .unwrap_or(false)
            && candidate.is_file()
        {
            candidate.parent().map(PathBuf::from)
        } else {
            None
        }
    })
}

/// Files that make up the bundled VI:MP client.
#[derive(Clone, Debug, Default)]
pub struct VimpBundle {
    pub dir: Option<PathBuf>,
    pub exe: Option<PathBuf>,
    pub asi: Option<PathBuf>,
    pub vicehook: Option<PathBuf>,
    pub loader: Option<PathBuf>,
    pub ini_example: Option<PathBuf>,
}

impl VimpBundle {
    /// True when the native VI:MP client (`.asi`) or its launcher CLI is present.
    pub fn is_installed(&self) -> bool {
        self.asi.is_some() || self.exe.is_some()
    }

    /// Directory that best represents the component for display / opening.
    pub fn display_path(&self) -> Option<PathBuf> {
        self.dir
            .clone()
            .or_else(|| self.exe.as_ref().and_then(|p| p.parent().map(PathBuf::from)))
            .or_else(|| self.asi.as_ref().and_then(|p| p.parent().map(PathBuf::from)))
    }
}

/// Locate bundled / installed VI:MP client files.
pub fn resolve_vimp_bundle() -> VimpBundle {
    let mut roots: Vec<PathBuf> = Vec::new();
    let mut push_unique = |roots: &mut Vec<PathBuf>, p: PathBuf| {
        if !roots.iter().any(|d| d == &p) {
            roots.push(p);
        }
    };
    // The deployed mods folder can contain a previous client. Always prefer
    // the launcher’s bundled client as the source for deployment.
    let bundled = runtime_root().join("vimp");
    if exe_in(&bundled, &["vimp.asi", "VIMP.asi"]).is_some() {
        push_unique(&mut roots, bundled);
    }
    if let Ok(env_dir) = std::env::var("ALT_VI_VIMP_DIR") {
        if !env_dir.trim().is_empty() {
            push_unique(&mut roots, PathBuf::from(env_dir));
        }
    }
    for root in bundle_roots() {
        push_unique(&mut roots, root.join("vimp"));
        push_unique(&mut roots, root.join("mods"));
        push_unique(&mut roots, root.clone());
    }
    if let Some(local) = dirs::data_local_dir() {
        push_unique(&mut roots, local.join("alt-vi").join("vimp"));
    }

    let mut bundle = VimpBundle::default();
    for dir in &roots {
        if bundle.exe.is_none() {
            bundle.exe = exe_in(dir, &["vimp.exe", "VIMP.exe"]);
        }
        if bundle.asi.is_none() {
            bundle.asi = exe_in(dir, &["vimp.asi", "VIMP.asi"])
                .or_else(|| exe_in(&dir.join("mods"), &["vimp.asi", "VIMP.asi"]));
        }
        if bundle.vicehook.is_none() {
            bundle.vicehook = exe_in(dir, &["ViceHook.dll"])
                .or_else(|| exe_in(&dir.join("mods"), &["ViceHook.dll"]));
        }
        if bundle.loader.is_none() {
            bundle.loader = exe_in(&dir.join("loader"), &["xinput1_4.dll"])
                .or_else(|| exe_in(dir, &["xinput1_4.dll"]));
        }
        if bundle.ini_example.is_none() {
            bundle.ini_example = exe_in(dir, &["vimp.ini.example", "vimp.ini"]);
        }
        if bundle.is_installed() && bundle.dir.is_none() {
            bundle.dir = Some(dir.clone());
        }
    }
    // Prefer the folder that holds vimp.exe / vimp.asi (not "mods") for display.
    if let Some(exe) = &bundle.exe {
        if let Some(parent) = exe.parent() {
            bundle.dir = Some(parent.to_path_buf());
        }
    } else if let Some(asi) = &bundle.asi {
        if let Some(parent) = asi.parent() {
            bundle.dir = Some(parent.to_path_buf());
        }
    }
    bundle
}

/// Locate the bundled SixM desktop component.
pub fn resolve_sixm_exe() -> Option<PathBuf> {
    let mut roots: Vec<PathBuf> = Vec::new();
    let mut push_unique = |roots: &mut Vec<PathBuf>, p: PathBuf| {
        if !roots.iter().any(|d| d == &p) {
            roots.push(p);
        }
    };
    if let Ok(env_dir) = std::env::var("ALT_VI_SIXM_DIR") {
        if !env_dir.trim().is_empty() {
            let p = PathBuf::from(env_dir);
            push_unique(&mut roots, p.clone());
            if let Some(parent) = p.parent() {
                push_unique(&mut roots, parent.to_path_buf());
            }
        }
    }
    for root in bundle_roots() {
        push_unique(&mut roots, root.join("sixm"));
        push_unique(&mut roots, root.clone());
    }
    if let Some(local) = dirs::data_local_dir() {
        push_unique(&mut roots, local.join("alt-vi").join("sixm"));
        push_unique(&mut roots, local.join("SixM"));
    }

    for dir in roots {
        if let Some(found) = exe_in(
            &dir,
            &[
                "sixm.exe",
                "SixM.exe",
                "sixm-online.exe",
                "SixM-Online.exe",
                "sixm-launcher.exe",
                "SixM-Launcher.exe",
            ],
        ) {
            return Some(found);
        }
        // Any single executable in a dedicated sixm resource folder counts.
        if dir
            .file_name()
            .map(|n| n.eq_ignore_ascii_case("sixm"))
            .unwrap_or(false)
        {
            if let Ok(entries) = std::fs::read_dir(&dir) {
                let mut exes: Vec<PathBuf> = entries
                    .filter_map(|e| e.ok().map(|e| e.path()))
                    .filter(|p| {
                        p.is_file()
                            && p.extension()
                                .map(|e| e.eq_ignore_ascii_case("exe"))
                                .unwrap_or(false)
                    })
                    .collect();
                exes.sort();
                if let Some(exe) = exes.into_iter().next() {
                    return Some(exe);
                }
            }
        }
    }
    None
}

/// Find the game installation from common locations without persisting.
pub fn find_game_dir(configured: Option<&str>) -> Option<PathBuf> {
    let is_game = |p: &Path| {
        p.join("game_scarlett_master.exe").exists()
            || p.join("MicrosoftGame.config").exists()
            || p.join("AppxManifest.xml").exists()
    };
    if let Some(path) = configured {
        let p = PathBuf::from(path);
        if is_game(&p) {
            return Some(p);
        }
    }
    let mut candidates: Vec<PathBuf> = Vec::new();
    let mut push = |p: PathBuf| {
        if !candidates.contains(&p) {
            candidates.push(p);
        }
    };
    if let Ok(env_dir) = std::env::var("ALT_VI_GAME_DIR") {
        if !env_dir.trim().is_empty() {
            push(PathBuf::from(env_dir));
        }
    }
    if let Ok(env_exe) = std::env::var("ALT_VI_GAME_EXE") {
        if let Some(parent) = Path::new(&env_exe).parent() {
            push(parent.to_path_buf());
        }
    }
    if let Some(data) = dirs::data_dir() {
        // Scan the Steam and Epic library folders for the game instead of naming it.
        for library in [
            data.join("Steam").join("steamapps").join("common"),
            data.join("Epic"),
        ] {
            if let Ok(entries) = std::fs::read_dir(&library) {
                for entry in entries.flatten() {
                    let path = entry.path();
                    if path.is_dir() {
                        push(path);
                    }
                }
            }
        }
    }
    if let Some(local) = dirs::data_local_dir() {
        push(local.join("larp").join("data"));
    }
    for root in bundle_roots() {
        push(root.join("game"));
        push(root);
    }
    candidates.into_iter().find(|p| is_game(p))
}

/// Candidate directories the launcher considers "its own" when locating optional
/// executables such as `vimp-server.exe`.
pub fn bundled_executable(names: &[&str]) -> Option<PathBuf> {
    for root in bundle_roots() {
        if let Some(found) = exe_in(&root, names) {
            return Some(found);
        }
        if let Some(found) = exe_in(&root.join("vimp"), names) {
            return Some(found);
        }
    }
    None
}
