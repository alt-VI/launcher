//! Bundled runtime resolution.
//!
//! alt-VI ships its compatibility layer (VODKA) and multiplayer components
//! (VI:MP client files and SixM) with the launcher. Everything here looks for
//! those files inside the launcher's own bundle before falling back to
//! well-known locations on the machine, so the UI never has to ask the user to
//! "install VODKA" or "add the VI:MP directory".

use std::path::{Path, PathBuf};

/// Directories where bundled resources can live, in priority order.
pub fn bundle_roots() -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    let mut push_unique = |dirs: &mut Vec<PathBuf>, p: PathBuf| {
        if !dirs.iter().any(|d| d == &p) {
            dirs.push(p);
        }
    };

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

/// Find the GTA VI installation from common locations without persisting.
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
        push(data.join("Steam").join("steamapps").join("common").join("Grand Theft Auto VI"));
        push(data.join("Steam").join("steamapps").join("common").join("GTA VI"));
        push(data.join("Epic").join("GTAVI"));
    }
    if let Some(local) = dirs::data_local_dir() {
        push(local.join("larp").join("data"));
    }
    for root in bundle_roots() {
        push(root.join("game"));
        push(root.join("GTAVI"));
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
