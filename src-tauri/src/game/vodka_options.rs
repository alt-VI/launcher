use serde::Deserialize;
use std::{
    collections::BTreeMap,
    path::{Path, PathBuf},
};
use tokio::process::Command;

#[derive(Deserialize)]
struct Definition {
    key: String,
    choices: Vec<String>,
    #[serde(rename = "launchOnly")]
    launch_only: bool,
    #[serde(default)]
    advanced: bool,
}

fn catalog() -> Vec<Definition> {
    serde_json::from_str(include_str!("../../../src/vodka-settings.json"))
        .expect("valid bundled VODKA settings catalog")
}

fn validated<'a>(values: &'a BTreeMap<String, String>, defs: &[Definition]) -> Result<(), String> {
    for (key, value) in values {
        let def = defs
            .iter()
            .find(|d| d.key == *key)
            .ok_or_else(|| format!("Unknown VODKA setting {key}"))?;
        if value == "default" || (value.is_empty() && def.choices.is_empty()) {
            continue;
        }
        let rgb = key == "launch.ds_lightbar" && {
            let hex = value.strip_prefix('#').unwrap_or(value);
            hex.len() == 6 && hex.bytes().all(|c| c.is_ascii_hexdigit())
        };
        if !def.choices.is_empty() && !def.choices.contains(value) && !rgb {
            return Err(format!("Invalid value for {key}"));
        }
        if value.contains(['\n', '\r', '\0']) {
            return Err(format!("Invalid value for {key}"));
        }
        if def.choices.is_empty() && is_path_setting(key) {
            if !Path::new(value).is_absolute() {
                return Err(format!("{key} must be an absolute path"));
            }
        } else if def.choices.is_empty() {
            let number: f64 = value
                .parse()
                .map_err(|_| format!("Invalid number for {key}"))?;
            if !number.is_finite()
                || (key != "launch.mip_bias" && (number < 0.0 || number.fract() != 0.0))
            {
                return Err(format!("Invalid number for {key}"));
            }
            if key == "launch.subrender_workers" && number > 255.0 {
                return Err("Worker count exceeds 255".into());
            }
            if key == "launch.subrender_workers" && number != 0.0 && !(5.0..=8.0).contains(&number)
            {
                return Err("Subrender workers must be 0 or 5–8".into());
            }
            if matches!(key.as_str(), "launch.stream_budget" | "launch.card_budget") && number < 1.0
            {
                return Err(format!("{key} must be positive"));
            }
        }
    }
    Ok(())
}

pub fn validate(values: &BTreeMap<String, String>) -> Result<(), String> {
    validated(values, &catalog())
}

fn is_path_setting(key: &str) -> bool {
    matches!(
        key,
        "launch.mfg_unlocker"
            | "launch.data_dir"
            | "launch.cache_dir"
            | "launch.bindings"
            | "launch.shader_replace"
            | "launch.mods_dir"
            | "launch.dlss_path"
            | "launch.fsr_path"
            | "launch.xess_path"
            | "launch.streamline_dir"
            | "launch.dlss_int8_dir"
    )
}

fn option<'a>(values: &'a BTreeMap<String, String>, key: &str) -> Option<&'a str> {
    values
        .get(&format!("launch.{key}"))
        .map(String::as_str)
        .filter(|v| !v.is_empty() && *v != "default")
}

pub fn directories(
    values: &BTreeMap<String, String>,
    data: PathBuf,
    cache: PathBuf,
) -> (PathBuf, PathBuf) {
    (
        option(values, "data_dir")
            .map(PathBuf::from)
            .unwrap_or(data),
        option(values, "cache_dir")
            .map(PathBuf::from)
            .unwrap_or(cache),
    )
}

pub fn runtime_paths(cmd: &mut Command, values: &BTreeMap<String, String>, runtime: &Path) {
    let shaders = option(values, "shader_replace")
        .map(PathBuf::from)
        .unwrap_or_else(|| runtime.join("shader-replace"));
    cmd.env("LARP_SHADER_REPLACE", shaders);
    for (key, env) in [
        ("bindings", "LARP_MNK_BINDINGS"),
        ("mods_dir", "LARP_MODS_DIR"),
        ("dlss_path", "LARP_DLSS_PATH"),
        ("fsr_path", "LARP_FSR_PATH"),
        ("xess_path", "LARP_XESS_PATH"),
        ("streamline_dir", "LARP_STREAMLINE_DIR"),
        ("dlss_int8_dir", "LARP_DLSS_INT8_DIR"),
    ] {
        if let Some(value) = option(values, key) {
            cmd.env(env, value);
        }
    }
}

/// Write only selected title settings to VODKA's per-title INI and apply launch options.
pub fn apply(
    cmd: &mut Command,
    values: &BTreeMap<String, String>,
    data: &Path,
    runtime: &Path,
    direct: bool,
) -> Result<(), String> {
    let defs = catalog();
    validated(values, &defs)?;
    runtime_paths(cmd, values, runtime);
    write_settings(values, data)?;
    let get = |key: &str| option(values, key);
    if let Some(resolution) = values.get("resolution").filter(|v| *v != "default") {
        cmd.env("LARP_RESOLUTION", resolution);
    }
    if direct {
        if let Some(console) = get("console") {
            cmd.arg("--console").arg(console);
        }
        for (key, flag) in [
            ("stream_budget", "--stream-budget"),
            ("card_budget", "--card-budget"),
        ] {
            if let Some(value) = get(key) {
                cmd.arg(flag).arg(value);
            }
        }
    }
    for (key, env, on_value) in [
        ("lazy_pipelines", "LARP_LAZY_PIPELINES", "1"),
        ("perf_overlay", "LARP_PERF_OVERLAY", "1"),
        ("hide_pipeline_banner", "LARP_HIDE_PIPELINE_BANNER", "1"),
        ("ultrawide", "LARP_ULTRAWIDE", "1"),
        ("disable_native_mods", "LARP_NO_MODS", "1"),
        ("vsync", "LARP_VSYNC", "1"),
        ("weather_fix", "LARP_WEATHER_FIX", "1"),
        ("rain_fix", "LARP_RAIN_FIX", "1"),
    ] {
        if let Some(value) = get(key) {
            cmd.env(env, if value == "on" { on_value } else { "0" });
        }
    }
    if let Some(value) = get("gpu_crash_diagnostics") {
        if value == "on" {
            cmd.env("LARP_D3D12_DRED", "1");
        } else {
            cmd.env_remove("LARP_D3D12_DRED");
        }
    }
    cmd.env("LARP_RT", get("rt").unwrap_or("hardware"));
    for (key, env) in [
        ("mip_bias", "LARP_MIP_BIAS"),
        ("subrender_workers", "LARP_SUBRENDER_WORKERS"),
        ("kept_mips_mb", "LARP_KEPT_MIPS_MB"),
        ("dstorage_cache_gb", "LARP_DSTORAGE_CACHE_GB"),
        ("dlss_preset", "LARP_DLSS_PRESET"),
    ] {
        if let Some(value) = get(key) {
            cmd.env(env, value);
        }
    }
    if get("use_mfg_unlocker") == Some("off") {
        cmd.env_remove("LARP_MFG_UNLOCKER");
    }
    if get("use_mfg_unlocker") == Some("on") {
        let custom = get("mfg_unlocker").map(PathBuf::from);
        let found = custom.or_else(|| {
            walkdir::WalkDir::new(runtime)
                .max_depth(5)
                .into_iter()
                .filter_map(Result::ok)
                .find(|e| {
                    e.file_name()
                        .to_string_lossy()
                        .eq_ignore_ascii_case("mfgUnlocker.dll")
                })
                .map(|e| e.into_path())
        });
        if let Some(path) = found {
            cmd.env("LARP_MFG_UNLOCKER", path);
        }
    }
    if let Some(mode) = get("dlss_int8").filter(|v| *v != "off") {
        cmd.env("LARP_DLSS_INT8", mode);
        if option(values, "dlss_int8_dir").is_none() {
            cmd.env("LARP_DLSS_INT8_DIR", runtime.join("dlss-int8"));
        }
    } else if get("dlss_int8") == Some("off") {
        cmd.env_remove("LARP_DLSS_INT8");
    }
    if get("allow_tearing") == Some("off") {
        cmd.env("LARP_NO_TEARING", "1");
    } else if get("allow_tearing") == Some("on") {
        cmd.env_remove("LARP_NO_TEARING");
    }
    if get("async_compute") == Some("off") {
        cmd.env("LARP_ASYNC_COMPUTE", "0");
    } else if get("async_compute") == Some("on") {
        cmd.env("LARP_ASYNC_COMPUTE", "1");
    }
    if let Some(v) = get("game_language").filter(|v| *v != "auto") {
        cmd.env("LARP_GAME_LANGUAGE", v);
    }
    if let Some(v) = get("ds_input") {
        if v == "native" {
            cmd.env("LARP_DUALSENSE", "native").env("LARP_DS_SDL", "0");
        }
        if v == "sdl" {
            cmd.env("LARP_DUALSENSE", "auto").env("LARP_DS_SDL", "1");
        }
    }
    if let Some(v) = get("ds_trigger_strength") {
        cmd.env("LARP_DS_TRIGGER_STRENGTH", v);
    }
    if let Some(v) = get("ds_lightbar").filter(|v| *v != "dynamic") {
        cmd.env("LARP_DS_LIGHTBAR", v);
    }
    if get("ds_triggers") == Some("off") {
        cmd.env("LARP_DS_TRIGGERS", "0");
    }
    if get("ds_haptics") == Some("off") {
        cmd.env("LARP_DS_HAPTICS", "0");
    }
    let owned: Vec<_> = [
        ("ultimate_edition", "9PN4LLBR8RCH"),
        ("vice_city_pack", "9PLVSSH8849X"),
    ]
    .into_iter()
    .filter_map(|(k, id)| (get(k) == Some("on")).then_some(id))
    .collect();
    if !owned.is_empty() {
        cmd.env("LARP_OWNED", owned.join(","));
    }
    Ok(())
}

pub fn write_settings(values: &BTreeMap<String, String>, data: &Path) -> Result<(), String> {
    let defs = catalog();
    validated(values, &defs)?;
    let path = data.join("7952987A").join("settings.ini");
    let previous = match std::fs::read_to_string(&path) {
        Ok(s) => s,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => String::new(),
        Err(e) => return Err(format!("Reading {}: {e}", path.display())),
    };
    let mut changes = BTreeMap::new();
    for def in &defs {
        if def.key.starts_with("launch.") {
            continue;
        }
        if let Some(value) = values.get(&def.key) {
            if !def.launch_only {
                changes.insert(def.key.as_str(), value.as_str());
            }
        }
    }
    if !changes.is_empty() {
        let mut lines = Vec::new();
        for line in previous.lines() {
            let key = line
                .split_once('=')
                .map(|(k, _)| k.trim().trim_start_matches('\u{feff}'));
            if !key.is_some_and(|k| changes.contains_key(k)) {
                lines.push(line.to_string());
            }
        }

        for advanced in [false, true] {
            let entries: Vec<_> = defs
                .iter()
                .filter(|d| {
                    !d.key.starts_with("launch.") && !d.launch_only && d.advanced == advanced
                })
                .filter_map(|d| {
                    changes
                        .get(d.key.as_str())
                        .filter(|v| **v != "default")
                        .map(|v| format!("{} = {}", d.key, v))
                })
                .collect();
            if !entries.is_empty() {
                lines.push(String::from(if advanced {
                    "[untested]"
                } else {
                    "[picture]"
                }));
                lines.extend(entries);
            }
        }
        std::fs::create_dir_all(path.parent().unwrap()).map_err(|e| e.to_string())?;
        std::fs::write(&path, format!("{}\n", lines.join("\n")))
            .map_err(|e| format!("Writing {}: {e}", path.display()))?;
    }
    Ok(())
}

/// Read supported title overrides without altering the user's INI.
pub fn read_settings(data: &Path) -> Result<BTreeMap<String, String>, String> {
    let path = data.join("7952987A").join("settings.ini");
    let text = match std::fs::read_to_string(&path) {
        Ok(text) => text,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(BTreeMap::new()),
        Err(e) => return Err(format!("Reading {}: {e}", path.display())),
    };
    let defs = catalog();
    let mut values = BTreeMap::new();
    for line in text.trim_start_matches('\u{feff}').lines() {
        let Some((key, value)) = line.split_once('=') else { continue };
        let key = key.trim();
        let value = value.split([';', '#']).next().unwrap_or("").trim();
        if let Some(def) = defs.iter().find(|d| d.key == key && !d.launch_only && !d.key.starts_with("launch.")) {
            if let Some(choice) = def.choices.iter().find(|c| c.eq_ignore_ascii_case(value)) {
                values.insert(key.to_string(), choice.clone());
            } else if value == "default" {
                values.remove(key);
            }
        }
    }
    Ok(values)
}

pub fn skip_intro(values: &BTreeMap<String, String>) -> bool {
    values
        .get("launch.skip_intro")
        .map_or(true, |v| v == "on" || v == "default")
}

pub fn prepare_args(cmd: &mut Command, values: &BTreeMap<String, String>) -> Result<(), String> {
    validate(values)?;
    if let Some(console) = values.get("launch.console").filter(|v| *v != "default") {
        cmd.arg("--console").arg(console);
    }
    match values.get("launch.prepare_mode").map(String::as_str) {
        Some("fast") => {}
        Some("balanced") => {
            cmd.arg("--prepare-mode").arg("balanced");
        }
        _ => {
            cmd.arg("--pipelines");
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn catalog_has_unique_keys_and_accepts_all_choices() {
        let defs = catalog();
        let mut keys = std::collections::HashSet::new();
        for def in &defs {
            assert!(keys.insert(&def.key), "duplicate {}", def.key);
            for choice in &def.choices {
                let values = BTreeMap::from([(def.key.clone(), choice.clone())]);
                assert!(validated(&values, &defs).is_ok(), "{}: {}", def.key, choice);
            }
        }
        assert!(validate(&BTreeMap::from([("upscaler".into(), "invalid".into())])).is_err());
    }

    #[test]
    fn writes_title_settings_and_passes_launch_options() {
        let root = std::env::temp_dir().join(format!("altvi-test-{}", uuid::Uuid::new_v4()));
        let mut cmd = Command::new("vodka.exe");
        let values = BTreeMap::from([
            ("upscaler".into(), "fsr".into()),
            ("resolution".into(), "2560x1440".into()),
            ("launch.console".into(), "series-x".into()),
        ]);
        apply(&mut cmd, &values, &root, &root, true).unwrap();
        let text = std::fs::read_to_string(root.join("7952987A/settings.ini")).unwrap();
        assert!(text.contains("upscaler = fsr"));
        assert!(!text.contains("resolution ="));
        assert!(cmd.as_std().get_args().any(|a| a == "series-x"));
        assert!(cmd
            .as_std()
            .get_envs()
            .any(|(k, v)| k == "LARP_RESOLUTION" && v == Some(std::ffi::OsStr::new("2560x1440"))));
        std::fs::remove_dir_all(root).unwrap();
    }
}
