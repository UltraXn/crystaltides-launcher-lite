// Prevents console window on Windows completely
#![windows_subsystem = "windows"]

#[cfg(target_os = "windows")]
fn apply_hardware_acceleration_override() {
    use std::io::Read;
    use std::path::PathBuf;

    let base_dir = std::env::var_os("CRYSTALTIDES_HOME")
        .and_then(|v| {
            let trimmed = v.to_string_lossy().trim().to_string();
            (!trimmed.is_empty()).then(|| PathBuf::from(trimmed))
        })
        .or_else(|| dirs::home_dir().map(|h| h.join(".crystaltides")));

    let Some(config_path) = base_dir.map(|d| d.join("hardware_config.json")) else {
        return;
    };
    let Ok(meta) = std::fs::symlink_metadata(&config_path) else {
        return;
    };
    if meta.file_type().is_symlink() || !meta.file_type().is_file() || meta.len() > 64 * 1024 {
        return;
    }
    let Ok(file) = std::fs::File::open(&config_path) else {
        return;
    };
    let mut content = String::new();
    if file.take(64 * 1024).read_to_string(&mut content).is_err() {
        return;
    }
    let Ok(json) = serde_json::from_str::<serde_json::Value>(&content) else {
        return;
    };
    if json
        .get("disable_hardware_acceleration")
        .and_then(|v| v.as_bool())
        == Some(true)
    {
        let existing = std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").unwrap_or_default();
        let already_present = existing
            .split_whitespace()
            .any(|arg| arg == "--disable-gpu");
        if !already_present {
            let merged = if existing.trim().is_empty() {
                "--disable-gpu".to_string()
            } else {
                format!("{} --disable-gpu", existing.trim())
            };
            std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", merged);
        }
    }
}

fn main() {
    #[cfg(target_os = "windows")]
    apply_hardware_acceleration_override();
    launcher_lite_tauri_lib::run()
}
