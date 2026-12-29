use std::fs;
use std::path::Path;
use std::process::{Command, Stdio};

use crate::setup::{OnStep, SetupStep};

fn desktop_file_belongs_to(desktop_path: &Path, install_dir: &Path) -> bool {
    let Ok(content) = fs::read_to_string(desktop_path) else {
        return false;
    };
    let expected = install_dir.to_string_lossy();
    content.lines().any(|line| {
        line.strip_prefix("Path=")
            .is_some_and(|p| super::same_dir(Path::new(p.trim()), install_dir))
            || line
                .strip_prefix("Exec=")
                .is_some_and(|e| e.contains(expected.as_ref()))
    })
}

pub fn register_system_app(
    target_exe: &Path,
    install_dir: &Path,
    _create_desktop_shortcut: bool,
    on_step: OnStep,
) -> Result<(), String> {
    on_step(SetupStep::Shortcuts);
    if let Some(data_dir) =
        dirs::data_dir().or_else(|| dirs::home_dir().map(|h| h.join(".local/share")))
    {
        let desktop_dir = data_dir.join("applications");
        fs::create_dir_all(&desktop_dir)
            .map_err(|e| format!("Error creando directorio de aplicaciones: {}", e))?;
        let desktop_file = desktop_dir.join("crystaltides-launcher.desktop");
        let content = super::desktop_entry::render(target_exe, install_dir);
        fs::write(&desktop_file, content)
            .map_err(|e| format!("Error escribiendo acceso directo .desktop: {}", e))?;

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            if let Ok(meta) = fs::metadata(target_exe) {
                let mut perms = meta.permissions();
                perms.set_mode(perms.mode() | 0o111);
                let _ = fs::set_permissions(target_exe, perms);
            }
        }

        let _ = Command::new("update-desktop-database")
            .arg("--")
            .arg(&desktop_dir)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .output();
    }
    Ok(())
}

pub fn unregister_system_app(
    install_dir: &Path,
    remove_user_data: bool,
    on_step: OnStep,
) -> Result<(), String> {
    on_step(SetupStep::Shortcuts);
    if let Some(data_dir) =
        dirs::data_dir().or_else(|| dirs::home_dir().map(|h| h.join(".local/share")))
    {
        let desktop_app = data_dir.join("applications/crystaltides-launcher.desktop");
        if desktop_file_belongs_to(&desktop_app, install_dir) {
            let _ = fs::remove_file(desktop_app);
        }
    }
    if let Some(desktop) = dirs::desktop_dir() {
        let desktop_user = desktop.join("crystaltides-launcher.desktop");
        if desktop_file_belongs_to(&desktop_user, install_dir) {
            let _ = fs::remove_file(desktop_user);
        }
    }

    on_step(SetupStep::Files);
    super::cleanup_install_dir(install_dir, remove_user_data);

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
