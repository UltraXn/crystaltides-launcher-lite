use crate::setup::{OnStep, SetupStep};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};

const CREATE_NO_WINDOW: u32 = 0x08000000;
use windows::core::{Interface, PCWSTR};
use windows::Win32::Foundation::ERROR_FILE_NOT_FOUND;
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoUninitialize, IPersistFile, CLSCTX_INPROC_SERVER,
    COINIT_APARTMENTTHREADED,
};
use windows::Win32::System::Registry::{
    RegCloseKey, RegCreateKeyW, RegDeleteKeyW, RegOpenKeyW, RegQueryValueExW, RegSetValueExW, HKEY,
    HKEY_CURRENT_USER, REG_EXPAND_SZ, REG_SZ, REG_VALUE_TYPE,
};
use windows::Win32::UI::Shell::{IShellLinkW, ShellLink};

struct ComScope {
    initialized: bool,
}

impl ComScope {
    // SAFETY: Inicializa la biblioteca COM para el hilo actual en modo Single-Threaded Apartment (STA).
    // Solo debe emparejarse con CoUninitialize cuando CoInitializeEx retorna S_OK o S_FALSE (`is_ok()`),
    // nunca cuando retorna RPC_E_CHANGED_MODE u otro error.
    #[allow(unsafe_code)]
    fn new() -> Self {
        let initialized = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED).is_ok() };
        ComScope { initialized }
    }
}

impl Drop for ComScope {
    #[allow(unsafe_code)]
    fn drop(&mut self) {
        if self.initialized {
            // SAFETY: Balanceado únicamente si CoInitializeEx tuvo éxito en este hilo.
            unsafe {
                CoUninitialize();
            }
        }
    }
}

#[allow(unsafe_code)]
fn create_native_shortcut(
    target_exe: &Path,
    work_dir: &Path,
    lnk_path: &Path,
    description: &str,
) -> Result<(), String> {
    let _com = ComScope::new();

    // SAFETY: CoCreateInstance crea la instancia COM de ShellLink. Los punteros UTF-16 pasados a los métodos
    // de IShellLinkW y IPersistFile están garantizados con terminación nula y longitud fija durante la llamada.
    unsafe {
        let shell_link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)
            .map_err(|e| format!("Error inicializando IShellLinkW: {}", e))?;

        let exe_str = target_exe.to_string_lossy().replace('/', "\\");
        let dir_str = work_dir.to_string_lossy().replace('/', "\\");
        let lnk_str = lnk_path.to_string_lossy().replace('/', "\\");

        let exe_u16: Vec<u16> = format!("{}\0", exe_str).encode_utf16().collect();
        let dir_u16: Vec<u16> = format!("{}\0", dir_str).encode_utf16().collect();
        let desc_u16: Vec<u16> = format!("{}\0", description).encode_utf16().collect();
        let lnk_u16: Vec<u16> = format!("{}\0", lnk_str).encode_utf16().collect();

        shell_link
            .SetPath(PCWSTR(exe_u16.as_ptr()))
            .map_err(|e| format!("Error en SetPath para acceso directo: {}", e))?;
        shell_link
            .SetWorkingDirectory(PCWSTR(dir_u16.as_ptr()))
            .map_err(|e| format!("Error en SetWorkingDirectory: {}", e))?;
        shell_link
            .SetDescription(PCWSTR(desc_u16.as_ptr()))
            .map_err(|e| format!("Error en SetDescription: {}", e))?;

        let persist_file: IPersistFile = shell_link
            .cast()
            .map_err(|e| format!("Error convirtiendo a IPersistFile: {}", e))?;

        if let Some(parent) = lnk_path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }

        persist_file
            .Save(PCWSTR(lnk_u16.as_ptr()), true)
            .map_err(|e| format!("Error guardando archivo .lnk: {}", e))?;
    }
    Ok(())
}

#[allow(unsafe_code)]
fn write_uninstall_registry(target_exe: &Path, install_dir: &Path) -> Result<(), String> {
    let subkey_str =
        "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CrystalTidesLauncherPapyrus\0";
    let subkey_utf16: Vec<u16> = subkey_str.encode_utf16().collect();

    let target_exe_clean = target_exe.to_string_lossy().replace('/', "\\");
    let install_dir_clean = install_dir.to_string_lossy().replace('/', "\\");

    // SAFETY: RegCreateKeyW y RegSetValueExW interactúan con el Registro de Windows del usuario actual (HKCU).
    // Los punteros UTF-16 están terminados en null y hkey se cierra de forma determinista con RegCloseKey.
    unsafe {
        let mut hkey = HKEY::default();
        let res = RegCreateKeyW(HKEY_CURRENT_USER, PCWSTR(subkey_utf16.as_ptr()), &mut hkey);

        if !res.is_ok() || hkey.is_invalid() {
            return Err(format!(
                "No se pudo crear o abrir clave de desinstalación en el Registro: {:?}",
                res
            ));
        }

        let set_value = |key: HKEY, name: &str, val: &str| -> Result<(), String> {
            let name_utf16: Vec<u16> = format!("{}\0", name).encode_utf16().collect();
            let val_utf16: Vec<u16> = format!("{}\0", val).encode_utf16().collect();
            let data_bytes = std::slice::from_raw_parts(
                val_utf16.as_ptr() as *const u8,
                val_utf16.len() * std::mem::size_of::<u16>(),
            );
            RegSetValueExW(
                key,
                PCWSTR(name_utf16.as_ptr()),
                None,
                REG_SZ,
                Some(data_bytes),
            )
            .ok()
            .map_err(|e| format!("Error en RegSetValueExW para {}: {}", name, e))
        };

        let write_result = (|| -> Result<(), String> {
            set_value(
                hkey,
                "DisplayName",
                "CrystalTides Launcher - Papyrus Edition",
            )?;
            set_value(hkey, "DisplayIcon", &format!("{},0", target_exe_clean))?;
            set_value(hkey, "Publisher", "CrystalTides")?;
            set_value(hkey, "InstallLocation", &install_dir_clean)?;
            set_value(
                hkey,
                "UninstallString",
                &format!("\"{}\" --uninstall", target_exe_clean),
            )?;
            set_value(
                hkey,
                "QuietUninstallString",
                &format!("\"{}\" --uninstall --silent", target_exe_clean),
            )?;
            set_value(hkey, "DisplayVersion", env!("CARGO_PKG_VERSION"))?;
            set_value(hkey, "URLInfoAbout", "https://crystaltides.net")?;
            Ok(())
        })();

        let _ = RegCloseKey(hkey);
        write_result?;
    }
    Ok(())
}

/// Tras una auto-actualización, refresca la entrada de «Aplicaciones instaladas» de Windows.
/// Solo toca la clave si pertenece a esta instalación; nunca registra una nueva.
pub(crate) fn refresh_registered_version(
    target_exe: &Path,
    install_dir: &Path,
) -> Result<(), String> {
    match get_registered_install_location() {
        Some(registered) if super::same_dir(install_dir, &registered) => {
            write_uninstall_registry(target_exe, install_dir)
        }
        _ => Ok(()),
    }
}

pub fn register_system_app(
    target_exe: &Path,
    install_dir: &Path,
    create_desktop_shortcut: bool,
    on_step: OnStep,
) -> Result<(), String> {
    // 1. Accesos directos (.lnk) nativos en Escritorio y Menú Inicio mediante COM IShellLinkW
    on_step(SetupStep::Shortcuts);
    if create_desktop_shortcut {
        if let Some(desktop) = dirs::desktop_dir() {
            let desktop_lnk = desktop.join("CrystalTides Launcher.lnk");
            let _ = create_native_shortcut(
                target_exe,
                install_dir,
                &desktop_lnk,
                "CrystalTides Launcher (Papyrus Edition)",
            );
        }
    }

    if let Some(data_dir) = dirs::data_dir() {
        let start_menu_programs = data_dir
            .join("Microsoft")
            .join("Windows")
            .join("Start Menu")
            .join("Programs")
            .join("CrystalTides");
        let start_menu_lnk = start_menu_programs.join("CrystalTides Launcher.lnk");
        let _ = create_native_shortcut(
            target_exe,
            install_dir,
            &start_menu_lnk,
            "CrystalTides Launcher (Papyrus Edition)",
        );
    }

    // 2. Registro oficial de Windows en HKCU (instantáneo vía Win32 Registry)
    on_step(SetupStep::Registry);
    write_uninstall_registry(target_exe, install_dir)?;
    register_url_protocol(target_exe)?;

    crate::logger::log(
        "INFO",
        "Sys",
        &format!(
            "Aplicación registrada en el sistema de forma nativa: {:?}",
            target_exe
        ),
    );

    Ok(())
}

#[allow(unsafe_code)]
fn register_url_protocol(target_exe: &Path) -> Result<(), String> {
    let target_exe_clean = target_exe.to_string_lossy().replace('/', "\\");
    let base_key = "Software\\Classes\\crystaltides\0";
    let base_utf16: Vec<u16> = base_key.encode_utf16().collect();

    let cmd_key = "Software\\Classes\\crystaltides\\shell\\open\\command\0";
    let cmd_utf16: Vec<u16> = cmd_key.encode_utf16().collect();

    // SAFETY: RegCreateKeyW y RegSetValueExW en HKCU para asociar crystaltides://
    unsafe {
        let set_value = |key: HKEY, name: &str, val: &str| -> Result<(), String> {
            let name_utf16: Vec<u16> = if name.is_empty() {
                vec![0]
            } else {
                format!("{}\0", name).encode_utf16().collect()
            };
            let val_utf16: Vec<u16> = format!("{}\0", val).encode_utf16().collect();
            let data_bytes = std::slice::from_raw_parts(
                val_utf16.as_ptr() as *const u8,
                val_utf16.len() * std::mem::size_of::<u16>(),
            );
            RegSetValueExW(
                key,
                PCWSTR(name_utf16.as_ptr()),
                None,
                REG_SZ,
                Some(data_bytes),
            )
            .ok()
            .map_err(|e| format!("Error en RegSetValueExW para {}: {}", name, e))
        };

        let mut hkey_base = HKEY::default();
        let res_base = RegCreateKeyW(
            HKEY_CURRENT_USER,
            PCWSTR(base_utf16.as_ptr()),
            &mut hkey_base,
        );
        if res_base.is_ok() && !hkey_base.is_invalid() {
            let _ = set_value(hkey_base, "", "URL:CrystalTides Protocol");
            let _ = set_value(hkey_base, "URL Protocol", "");
            let _ = RegCloseKey(hkey_base);
        }

        let mut hkey_cmd = HKEY::default();
        let res_cmd = RegCreateKeyW(HKEY_CURRENT_USER, PCWSTR(cmd_utf16.as_ptr()), &mut hkey_cmd);
        if res_cmd.is_ok() && !hkey_cmd.is_invalid() {
            let cmd_str = format!("\"{}\" \"%1\"", target_exe_clean);
            let _ = set_value(hkey_cmd, "", &cmd_str);
            let _ = RegCloseKey(hkey_cmd);
        }
    }
    Ok(())
}

#[allow(unsafe_code)]
fn delete_uninstall_registry() {
    let parent_subkey = "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\0";
    let parent_utf16: Vec<u16> = parent_subkey.encode_utf16().collect();

    // SAFETY: Apertura y eliminación de subclaves de desinstalación de CrystalTides en HKCU.
    // Todas las cadenas están terminadas en null y parent_hkey se cierra con RegCloseKey.
    unsafe {
        let mut parent_hkey = HKEY::default();
        if RegOpenKeyW(
            HKEY_CURRENT_USER,
            PCWSTR(parent_utf16.as_ptr()),
            &mut parent_hkey,
        )
        .is_ok()
            && !parent_hkey.is_invalid()
        {
            for sub in &[
                "CrystalTidesLauncherPapyrus",
                "CrystalTidesLauncher",
                "CTLauncher",
            ] {
                let sub_utf16: Vec<u16> = format!("{}\0", sub).encode_utf16().collect();
                let _ = RegDeleteKeyW(parent_hkey, PCWSTR(sub_utf16.as_ptr()));
            }
            let _ = RegCloseKey(parent_hkey);
        }

        // Eliminar también la asociación de protocolo Software\Classes\crystaltides
        for sub in &[
            "Software\\Classes\\crystaltides\\shell\\open\\command\0",
            "Software\\Classes\\crystaltides\\shell\\open\0",
            "Software\\Classes\\crystaltides\\shell\0",
            "Software\\Classes\\crystaltides\0",
        ] {
            let sub_utf16: Vec<u16> = sub.encode_utf16().collect();
            let _ = RegDeleteKeyW(HKEY_CURRENT_USER, PCWSTR(sub_utf16.as_ptr()));
        }
    }
}

fn delete_installed_shortcuts() {
    if let Some(desktop) = dirs::desktop_dir() {
        let _ = std::fs::remove_file(desktop.join("CrystalTides Launcher.lnk"));
        let _ = std::fs::remove_file(desktop.join("CTLauncher.lnk"));
    }
    if let Some(data_dir) = dirs::data_dir() {
        let start_menu_dir = data_dir
            .join("Microsoft")
            .join("Windows")
            .join("Start Menu")
            .join("Programs");
        let _ = std::fs::remove_file(start_menu_dir.join("CrystalTides Launcher.lnk"));
        let _ = std::fs::remove_dir_all(start_menu_dir.join("CrystalTides"));
    }
}

pub fn unregister_system_app(
    install_dir: &Path,
    remove_user_data: bool,
    on_step: OnStep,
) -> Result<(), String> {
    // Registro y accesos directos: solo si pertenecen a esta instalación.
    // Ante error leyendo el registro (fail-closed) no se borra el registro global.
    let owns_registration = match query_registered_install_location() {
        Ok(registered) => {
            let owns = super::owns_system_registration(install_dir, registered.as_deref());
            if !owns {
                crate::logger::log(
                    "WARN",
                    "Sys",
                    &format!(
                        "{:?} no es la instalación registrada ({:?}); se conservan registro y accesos directos.",
                        install_dir, registered
                    ),
                );
            }
            owns
        }
        Err(e) => {
            crate::logger::log(
                "WARN",
                "Sys",
                &format!(
                    "No se pudo verificar el propietario en el registro ({}); se conservan registro y accesos directos.",
                    e
                ),
            );
            false
        }
    };

    on_step(SetupStep::Shortcuts);
    if owns_registration {
        delete_installed_shortcuts();
    }

    // Limpieza de archivos en disco (conservando datos de usuario si remove_user_data es false)
    on_step(SetupStep::Files);
    super::cleanup_install_dir(install_dir, remove_user_data);

    // La entrada de «Aplicaciones instaladas» va al final: si algo corta el proceso antes, se
    // puede volver a desinstalar desde Windows.
    on_step(SetupStep::Registry);
    if owns_registration {
        delete_uninstall_registry();
    }

    crate::logger::log(
        "INFO",
        "Sys",
        &format!(
            "Aplicación desregistrada del sistema nativamente: {:?}",
            install_dir
        ),
    );

    Ok(())
}

fn resolve_system_powershell() -> PathBuf {
    let sys_root = std::env::var_os("SystemRoot")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(r"C:\Windows"));
    sys_root
        .join("System32")
        .join("WindowsPowerShell")
        .join("v1.0")
        .join("powershell.exe")
}

/// Borra `bin/` en cuanto este proceso termine: Windows no deja borrar un ejecutable en uso.
pub fn schedule_self_deletion(target_dir: &Path) -> Result<(), String> {
    delete_program_after(target_dir, std::process::id()).map(drop)
}

fn delete_program_after(target_dir: &Path, pid: u32) -> Result<Child, String> {
    let bin_dir = target_dir.join("bin");
    let root_exe = target_dir.join("CrystalTidesLauncher.exe");

    let bin_dir_clean = bin_dir.to_string_lossy().replace('/', "\\");
    let root_exe_clean = root_exe.to_string_lossy().replace('/', "\\");
    let target_dir_clean = target_dir.to_string_lossy().replace('/', "\\");

    // Borrado seguro sin seguir NTFS junctions / reparse points (mitiga PowerShell 5.1 Remove-Item -Recurse)
    let script = "\
        function Remove-SafeTree([string]$p) { \
            if (-not (Test-Path -LiteralPath $p)) { return }; \
            $item = Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; \
            if ($null -eq $item) { return }; \
            if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { \
                if ($item.PSIsContainer) { [IO.Directory]::Delete($p, $false) } else { [IO.File]::Delete($p) }; \
                return \
            }; \
            if ($item.PSIsContainer) { \
                foreach ($child in @(Get-ChildItem -LiteralPath $p -Force -ErrorAction SilentlyContinue)) { \
                    Remove-SafeTree $child.FullName \
                }; \
                [IO.Directory]::Delete($p, $false) \
            } else { \
                [IO.File]::Delete($p) \
            } \
        }; \
        Wait-Process -Id $env:CT_PID -ErrorAction SilentlyContinue; \
        Start-Sleep -Seconds 2; \
        try { Remove-SafeTree $env:CT_BIN_DIR } catch {}; \
        try { Remove-SafeTree $env:CT_ROOT_EXE } catch {}; \
        try { \
            if (Test-Path -LiteralPath $env:CT_ROOT_DIR) { \
                $items = Get-ChildItem -LiteralPath $env:CT_ROOT_DIR -Force -ErrorAction SilentlyContinue; \
                if ($null -eq $items -or $items.Count -eq 0) { \
                    [IO.Directory]::Delete($env:CT_ROOT_DIR, $false) \
                } \
            } \
        } catch {}";

    let powershell_exe = resolve_system_powershell();
    if !powershell_exe.is_file() {
        return Err(format!(
            "No se encontró Windows PowerShell en {:?}",
            powershell_exe
        ));
    }

    Command::new(&powershell_exe)
        .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", script])
        .env("CT_BIN_DIR", &bin_dir_clean)
        .env("CT_ROOT_EXE", &root_exe_clean)
        .env("CT_ROOT_DIR", &target_dir_clean)
        .env("CT_PID", pid.to_string())
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| format!("No se pudo programar la auto-eliminación: {}", e))
}

#[allow(unsafe_code)]
fn query_registered_install_location() -> Result<Option<PathBuf>, String> {
    let subkey_str =
        "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CrystalTidesLauncherPapyrus\0";
    let subkey_utf16: Vec<u16> = subkey_str.encode_utf16().collect();
    let val_name: Vec<u16> = "InstallLocation\0".encode_utf16().collect();

    // SAFETY: Consulta en dos pasos (tamaño y datos) de InstallLocation en HKCU.
    unsafe {
        let mut hkey = HKEY::default();
        let res = RegOpenKeyW(HKEY_CURRENT_USER, PCWSTR(subkey_utf16.as_ptr()), &mut hkey);
        if res == ERROR_FILE_NOT_FOUND {
            return Ok(None);
        }
        if !res.is_ok() || hkey.is_invalid() {
            return Err(format!("Error abriendo clave de desinstalación: {:?}", res));
        }

        let mut byte_len: u32 = 0;
        let mut val_type = REG_VALUE_TYPE(0);
        let size_res = RegQueryValueExW(
            hkey,
            PCWSTR(val_name.as_ptr()),
            None,
            Some(&mut val_type),
            None,
            Some(&mut byte_len),
        );
        if size_res == ERROR_FILE_NOT_FOUND {
            let _ = RegCloseKey(hkey);
            return Ok(None);
        }
        if !size_res.is_ok() {
            let _ = RegCloseKey(hkey);
            return Err(format!(
                "Error consultando tamaño de InstallLocation: {:?}",
                size_res
            ));
        }
        if (val_type != REG_SZ && val_type != REG_EXPAND_SZ) || byte_len == 0 || byte_len > 65536 {
            let _ = RegCloseKey(hkey);
            return Err(format!(
                "Valor InstallLocation con tipo o tamaño inválido ({:?}, {} bytes)",
                val_type, byte_len
            ));
        }

        let u16_cap = (byte_len as usize).div_ceil(std::mem::size_of::<u16>());
        let mut buf = vec![0u16; u16_cap];
        let mut actual_bytes = (buf.len() * std::mem::size_of::<u16>()) as u32;
        let query_res = RegQueryValueExW(
            hkey,
            PCWSTR(val_name.as_ptr()),
            None,
            Some(&mut val_type),
            Some(buf.as_mut_ptr() as *mut u8),
            Some(&mut actual_bytes),
        );
        let _ = RegCloseKey(hkey);

        if !query_res.is_ok() {
            return Err(format!("Error leyendo InstallLocation: {:?}", query_res));
        }
        let u16_len = ((actual_bytes as usize) / std::mem::size_of::<u16>()).min(buf.len());
        let s = String::from_utf16_lossy(&buf[..u16_len])
            .trim_end_matches('\0')
            .trim()
            .to_string();
        if s.is_empty() {
            Ok(None)
        } else {
            Ok(Some(PathBuf::from(s)))
        }
    }
}

pub fn get_registered_install_location() -> Option<PathBuf> {
    query_registered_install_location().ok().flatten()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deletes_the_program_only_after_it_closes() {
        let dir = tempfile::tempdir().unwrap();
        let bin = dir.path().join("bin");
        std::fs::create_dir(&bin).unwrap();
        let exe = bin.join("CrystalTidesLauncher.exe");
        let system_root = PathBuf::from(std::env::var_os("SystemRoot").unwrap());
        std::fs::copy(system_root.join("System32").join("PING.EXE"), &exe).unwrap();

        // Una ventana que sigue abierta más tiempo que la espera del script
        let mut open_window = Command::new(&exe)
            .args(["-n", "6", "127.0.0.1"])
            .stdout(Stdio::null())
            .spawn()
            .unwrap();
        let mut cleaner = delete_program_after(dir.path(), open_window.id()).unwrap();
        open_window.wait().unwrap();
        cleaner.wait().unwrap();

        assert!(!bin.exists());
    }
}
