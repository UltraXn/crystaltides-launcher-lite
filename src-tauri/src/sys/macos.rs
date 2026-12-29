use std::fs;
use std::path::Path;
use std::process::{Command, Stdio};

use crate::setup::{OnStep, SetupStep};

pub fn register_system_app(
    target_exe: &Path,
    _install_dir: &Path,
    _create_desktop_shortcut: bool,
    on_step: OnStep,
) -> Result<(), String> {
    on_step(SetupStep::Shortcuts);
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        if let Ok(meta) = fs::metadata(target_exe) {
            let mut perms = meta.permissions();
            perms.set_mode(perms.mode() | 0o111);
            let _ = fs::set_permissions(target_exe, perms);
        }
    }

    // Quitar atributo de cuarentena únicamente del binario instalado, no de toda la carpeta install_dir
    let _ = Command::new("/usr/bin/xattr")
        .arg("-d")
        .arg("com.apple.quarantine")
        .arg("--")
        .arg(target_exe)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .output();

    Ok(())
}

pub fn unregister_system_app(
    install_dir: &Path,
    remove_user_data: bool,
    on_step: OnStep,
) -> Result<(), String> {
    // 1. Limpieza de archivos en disco (conservando datos de usuario si remove_user_data es false)
    on_step(SetupStep::Files);
    super::cleanup_install_dir(install_dir, remove_user_data);

    // 2. Limpieza de bundle de macOS solo si corresponde a la instalación principal del usuario
    if let Some(home) = dirs::home_dir() {
        let default_install = home.join(".crystaltides");
        if super::same_dir(install_dir, &default_install) {
            let app_bundle = home.join("Applications/CrystalTides Launcher.app");
            if app_bundle.exists() {
                let _ = fs::remove_dir_all(app_bundle);
            }
        }
    }

    Ok(())
}

pub fn schedule_self_deletion(target_dir: &Path) -> Result<(), String> {
    let bin_dir = target_dir.join("bin");
    let root_exe = target_dir.join("CrystalTidesLauncher");

    let script = "sleep 2; \
        [ -d \"$1\" ] && rm -rf -- \"$1\"; \
        [ -f \"$2\" ] && rm -f -- \"$2\"; \
        [ -d \"$3\" ] && rmdir -- \"$3\" 2>/dev/null || true";

    Command::new("/bin/sh")
        .args(["-c", script, "self_delete"])
        .arg(&bin_dir)
        .arg(&root_exe)
        .arg(target_dir)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("No se pudo programar la auto-eliminación: {}", e))?;

    Ok(())
}
