mod agent;
mod block_textures;
mod boost_jars;
mod crash_doctor;
mod db;
mod delta_patch;
mod discord_rpc;
pub mod downloader;
pub mod error;
mod game_marker;
mod gpu_preset;
mod hardware;
mod importer;
mod java_manager;
pub mod keyring_store;
mod logger;
mod mod_icons;
mod mod_sync;
mod nbt_manager;
pub mod network;
pub mod paths;
mod process_manager;
mod self_update;
mod setup;
mod sys;
mod version_manager;

use setup::{OnStep, SetupError, SetupStep};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(serde::Serialize, serde::Deserialize, Debug, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum BootMode {
    Uninstall,
    Install,
    Launcher,
}

impl std::fmt::Display for BootMode {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            BootMode::Uninstall => write!(f, "uninstall"),
            BootMode::Install => write!(f, "install"),
            BootMode::Launcher => write!(f, "launcher"),
        }
    }
}

#[derive(serde::Serialize, serde::Deserialize, Debug, Clone, PartialEq, Eq)]
pub struct DeepLinkTarget {
    pub action: String,
    pub server: Option<String>,
    pub profile: Option<String>,
    #[serde(rename = "rawUri")]
    pub raw_uri: String,
}

/// Dominio de los servidores oficiales. El deep link fija el servidor y lanza el juego sin
/// confirmación, así que una web ajena no debe poder mandar al jugador a otro host.
const OFFICIAL_SERVER_DOMAIN: &str = "crystaltidessmp.net";

fn is_official_server(server: &str) -> bool {
    let host = server
        .split(':')
        .next()
        .unwrap_or_default()
        .to_ascii_lowercase();
    host == OFFICIAL_SERVER_DOMAIN || host.ends_with(&format!(".{OFFICIAL_SERVER_DOMAIN}"))
}

fn is_valid_server_address(server: &str) -> bool {
    let s = server.trim();
    if s.is_empty() || s.len() > 255 {
        return false;
    }
    // Rechazar espacios o caracteres de control
    if s.chars()
        .any(|c| c.is_ascii_whitespace() || c.is_ascii_control())
    {
        return false;
    }
    // Rechazar flags iniciales como "-" o caracteres no permitidos
    if s.starts_with('-') || s.starts_with('.') || s.ends_with('-') || s.ends_with('.') {
        return false;
    }
    let parts: Vec<&str> = s.split(':').collect();
    if parts.len() > 2 {
        return false;
    }
    let host = parts[0];
    if host.is_empty()
        || host.starts_with('-')
        || host.starts_with('.')
        || host.ends_with('-')
        || host.ends_with('.')
    {
        return false;
    }
    if host.contains("..") {
        return false;
    }
    if !host
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-')
    {
        return false;
    }
    if parts.len() == 2 {
        let port_str = parts[1];
        if port_str.is_empty()
            || port_str.len() > 5
            || !port_str.chars().all(|c| c.is_ascii_digit())
        {
            return false;
        }
        if let Ok(port) = port_str.parse::<u32>() {
            if port == 0 || port > 65535 {
                return false;
            }
        } else {
            return false;
        }
    }
    true
}

fn percent_decode(input: &str) -> Option<String> {
    let bytes = input.as_bytes();
    let mut decoded = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            if i + 2 < bytes.len() {
                let h1 = (bytes[i + 1] as char).to_digit(16)?;
                let h2 = (bytes[i + 2] as char).to_digit(16)?;
                decoded.push(((h1 << 4) | h2) as u8);
                i += 3;
            } else {
                return None;
            }
        } else {
            decoded.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(decoded).ok()
}

pub fn parse_deep_link_arg(args: &[String]) -> Option<DeepLinkTarget> {
    let scheme_prefix = "crystaltides://";
    for raw_arg in args {
        let trimmed_arg = raw_arg.trim().trim_matches('"');
        // `get` y no `[..]`: el corte puede caer dentro de una letra acentuada (C:\Users\Joaquín)
        if trimmed_arg
            .get(..scheme_prefix.len())
            .is_some_and(|prefix| prefix.eq_ignore_ascii_case(scheme_prefix))
        {
            let payload = &trimmed_arg[scheme_prefix.len()..];
            let (action_part, query_part) = match payload.split_once('?') {
                Some((act, q)) => (act, Some(q)),
                None => (payload, None),
            };

            let raw_action = action_part.trim_matches('/');
            if raw_action.is_empty() || raw_action.len() > 64 {
                return None;
            }
            if !raw_action
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
            {
                return None;
            }
            let action = raw_action.to_ascii_lowercase();

            let mut server: Option<String> = None;
            let mut profile: Option<String> = None;

            if let Some(query) = query_part {
                for pair in query.split('&') {
                    if pair.trim().is_empty() {
                        continue;
                    }
                    let (raw_k, raw_v) = match pair.split_once('=') {
                        Some((k, v)) => (k, v),
                        None => (pair, ""),
                    };

                    let key_decoded = percent_decode(raw_k)?.to_ascii_lowercase();
                    let val_decoded = percent_decode(raw_v)?;

                    if key_decoded == "server" {
                        if !is_valid_server_address(&val_decoded)
                            || !is_official_server(&val_decoded)
                        {
                            return None;
                        }
                        server = Some(val_decoded);
                    } else if key_decoded == "profile" {
                        if !is_valid_instance_id(&val_decoded) {
                            return None;
                        }
                        profile = Some(val_decoded);
                    }
                }
            }

            return Some(DeepLinkTarget {
                action,
                server,
                profile,
                raw_uri: raw_arg.clone(),
            });
        }
    }
    None
}

#[derive(serde::Serialize)]
pub struct BootContext {
    pub mode: BootMode,
    #[serde(rename = "defaultInstallDir")]
    pub default_install_dir: String,
    #[serde(rename = "currentExe")]
    pub current_exe: String,
    #[serde(rename = "isInstalled")]
    pub is_installed: bool,
    pub os: String,
    #[serde(rename = "deepLink")]
    pub deep_link: Option<DeepLinkTarget>,
}

/// El directorio de instalación tiene que ser uno dedicado (ver `paths::check_dedicated_dir`):
/// la desinstalación borra carpetas dentro de él, y no podría retirarse de una carpeta del
/// sistema o del Escritorio sin arrastrar lo que ya había allí.
pub fn validate_install_dir(target_dir: &str) -> Result<PathBuf, String> {
    let path = paths::require_absolute_path(target_dir)?;
    paths::check_dedicated_dir(&path)?;
    Ok(path)
}

/// Resuelve el directorio de instalación activo: predeterminado, registrado en el sistema
/// o el contenedor del ejecutable (`<dir>/bin/<exe>`).
pub(crate) fn resolve_install_dir(current_exe: &Path) -> PathBuf {
    let default_dir =
        sys::get_default_install_dir().unwrap_or_else(|| PathBuf::from(".crystaltides"));
    let explicit_home = std::env::var_os("CRYSTALTIDES_HOME")
        .is_some_and(|home| !home.to_string_lossy().trim().is_empty());

    pick_install_dir(
        default_dir,
        explicit_home,
        sys::get_registered_install_location,
        current_exe,
    )
}

/// Con `CRYSTALTIDES_HOME` definido ese directorio es la única instalación válida, aunque
/// aún no esté instalado: nunca se recurre al registro ni a la ruta del ejecutable, para que
/// una sesión aislada (desarrollo, tests) no pueda actualizar ni leer la instalación del usuario.
fn pick_install_dir(
    default_dir: PathBuf,
    explicit_home: bool,
    registered_install_location: impl FnOnce() -> Option<PathBuf>,
    current_exe: &Path,
) -> PathBuf {
    if explicit_home || sys::is_app_installed(&default_dir) {
        default_dir
    } else if let Some(reg_dir) = registered_install_location() {
        if sys::is_app_installed(&reg_dir) {
            reg_dir
        } else {
            default_dir
        }
    } else if let Some(parent_root) = current_exe.parent().and_then(|p| p.parent()) {
        if sys::is_app_installed(parent_root) {
            parent_root.to_path_buf()
        } else {
            default_dir
        }
    } else {
        default_dir
    }
}

#[tauri::command]
fn get_boot_context() -> BootContext {
    let args: Vec<String> = std::env::args().collect();
    let current_exe = std::env::current_exe().unwrap_or_default();
    let resolved_install_dir = resolve_install_dir(&current_exe);
    let is_installed = sys::is_app_installed(&resolved_install_dir);
    let deep_link = parse_deep_link_arg(&args);

    // Las actualizaciones (`/UPDATE` del updater) se resuelven antes de crear la ventana,
    // en `self_update::perform_update_handoff` desde `run()`.

    // 1. Argumentos CLI explícitos
    if args.iter().any(|arg| arg == "--uninstall" || arg == "-u") {
        return BootContext {
            mode: BootMode::Uninstall,
            default_install_dir: resolved_install_dir.to_string_lossy().to_string(),
            current_exe: current_exe.to_string_lossy().to_string(),
            is_installed,
            os: std::env::consts::OS.to_string(),
            deep_link,
        };
    }

    if args.iter().any(|arg| arg == "--install" || arg == "-i") {
        return BootContext {
            mode: BootMode::Install,
            default_install_dir: resolved_install_dir.to_string_lossy().to_string(),
            current_exe: current_exe.to_string_lossy().to_string(),
            is_installed,
            os: std::env::consts::OS.to_string(),
            deep_link,
        };
    }

    // Auto-asegurar directorios esenciales de usuario
    let _ = fs::create_dir_all(resolved_install_dir.join("mods"));
    let _ = fs::create_dir_all(resolved_install_dir.join("profiles"));
    let _ = fs::create_dir_all(resolved_install_dir.join("bin"));
    let _ = fs::create_dir_all(resolved_install_dir.join("assets"));
    let _ = fs::create_dir_all(resolved_install_dir.join("runtimes"));
    version_manager::cleanup_installer_artifacts(&resolved_install_dir);

    // 2. Detección inteligente por ruta, nombre o CLI
    let exe_name = current_exe
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .to_lowercase();
    let is_portable =
        args.iter().any(|arg| arg == "--portable" || arg == "-p") || exe_name.contains("portable");
    let is_in_install_dir = current_exe.starts_with(&resolved_install_dir);
    let is_setup_binary = exe_name.contains("install") || exe_name.contains("setup");

    let mode = if !is_portable
        && (args.iter().any(|arg| arg == "--install" || arg == "-i")
            || is_setup_binary
            || (!is_installed && !is_in_install_dir))
    {
        BootMode::Install
    } else {
        BootMode::Launcher
    };

    BootContext {
        mode,
        default_install_dir: resolved_install_dir.to_string_lossy().to_string(),
        current_exe: current_exe.to_string_lossy().to_string(),
        is_installed,
        os: std::env::consts::OS.to_string(),
        deep_link,
    }
}

fn perform_self_install_sync(
    target_dir: &str,
    create_desktop_shortcut: Option<bool>,
    on_step: OnStep,
) -> Result<(), String> {
    on_step(SetupStep::Folder);
    let path = validate_install_dir(target_dir)?;
    if !path.exists() {
        fs::create_dir_all(&path).map_err(|e| format!("Error al crear directorio: {}", e))?;
    }

    // Estructura de carpetas aisladas
    let _ = fs::create_dir_all(path.join("mods"));
    let _ = fs::create_dir_all(path.join("profiles"));
    fs::create_dir_all(path.join("bin"))
        .map_err(|e| format!("Error al crear directorio: {}", e))?;
    let _ = fs::create_dir_all(path.join("assets"));
    let _ = fs::create_dir_all(path.join("runtimes"));

    let is_windows = cfg!(target_os = "windows");
    let exe_name = if is_windows {
        "CrystalTidesLauncher.exe"
    } else {
        "CrystalTidesLauncher"
    };

    let current_exe = std::env::current_exe()
        .map_err(|e| format!("Error obteniendo ejecutable actual: {}", e))?;
    let target_launcher = path.join("bin").join(exe_name);

    // Copiar ejecutable actual a ~/.crystaltides/bin/
    on_step(SetupStep::Files);
    if current_exe != target_launcher {
        fs::copy(&current_exe, &target_launcher).map_err(|e| {
            format!(
                "Error al copiar ejecutable a la carpeta de instalación: {}",
                e
            )
        })?;
    }

    // Metadatos de instalación atómicos
    let installed_file = path.join(".installed.json");
    let tmp_file = path.join(".installed.json.tmp");
    let metadata = serde_json::json!({
        "installed": true,
        "productName": "CrystalTides Launcher - Papyrus Edition",
        "installedAt": chrono_now(),
        "version": env!("CARGO_PKG_VERSION"),
        "os": std::env::consts::OS,
        "executable": target_launcher.to_string_lossy().to_string()
    });
    fs::write(&tmp_file, metadata.to_string())
        .map_err(|e| format!("Error escribiendo metadata de instalación: {}", e))?;
    fs::rename(&tmp_file, &installed_file)
        .map_err(|e| format!("Error atomizando .installed.json: {}", e))?;

    // Registro en el SO y accesos directos
    sys::register_system_app(
        &target_launcher,
        &path,
        create_desktop_shortcut.unwrap_or(true),
        on_step,
    )?;

    Ok(())
}

/// Lanza `work` fuera del hilo de la ventana y le va mandando los pasos (`setup-step`).
async fn run_setup(
    app: tauri::AppHandle,
    work: impl FnOnce(OnStep) -> Result<(), String> + Send + 'static,
) -> Result<(), SetupError> {
    use tauri::Emitter;
    tokio::task::spawn_blocking(move || {
        setup::run_steps(
            |step| {
                let _ = app.emit("setup-step", step);
            },
            work,
        )
    })
    .await
    .unwrap_or_else(|e| {
        Err(SetupError {
            step: None,
            message: e.to_string(),
        })
    })
}

#[tauri::command]
async fn perform_self_install(
    app: tauri::AppHandle,
    target_dir: String,
    create_desktop_shortcut: Option<bool>,
) -> Result<(), SetupError> {
    run_setup(app, move |on_step| {
        perform_self_install_sync(&target_dir, create_desktop_shortcut, on_step)
    })
    .await
}

pub fn launch_installed_app_sync(target_dir: &str) -> Result<(), String> {
    agent::validate_game_dir(target_dir)?;
    let is_windows = cfg!(target_os = "windows");
    let exe_name = if is_windows {
        "CrystalTidesLauncher.exe"
    } else {
        "CrystalTidesLauncher"
    };

    let bin_path = Path::new(target_dir).join("bin").join(exe_name);
    let root_path = Path::new(target_dir).join(exe_name);

    let target = if bin_path.exists() {
        bin_path
    } else if root_path.exists() {
        root_path
    } else {
        return Err("No se encontró el ejecutable instalado.".to_string());
    };

    let _ = Command::new(&target)
        .current_dir(target_dir)
        .spawn()
        .map_err(|e| format!("Error al iniciar el Launcher: {}", e))?;

    Ok(())
}

#[tauri::command]
async fn launch_installed_app(target_dir: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || launch_installed_app_sync(&target_dir))
        .await
        .map_err(|e| e.to_string())?
}

/// `.installed.json` de CrystalTides en `dir`: autentica una instalación en una carpeta
/// personalizada que no consta en el registro (Linux/macOS no tienen registro).
fn has_crystaltides_install_marker(dir: &Path) -> bool {
    let Ok(content) = fs::read_to_string(dir.join(".installed.json")) else {
        return false;
    };
    let Ok(val) = serde_json::from_str::<serde_json::Value>(&content) else {
        return false;
    };
    let is_installed = val
        .get("installed")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let prod_name = val
        .get("productName")
        .and_then(|v| v.as_str())
        .unwrap_or("");
    is_installed && prod_name.contains("CrystalTides")
}

/// Directorio que se puede desinstalar: uno dedicado (nunca la raíz del disco, el home, el
/// Escritorio ni carpetas del sistema) que sea, o esté dentro de, la instalación predeterminada
/// o la registrada, o que tenga el `.installed.json` de CrystalTides. Devuelve la ruta
/// normalizada.
pub fn is_authorized_uninstall_target(path: &Path) -> Result<PathBuf, String> {
    paths::check_dedicated_dir(path)?;
    let target = paths::normalize_for_compare(path);

    let is_known_install = sys::get_default_install_dir()
        .into_iter()
        .chain(sys::get_registered_install_location())
        .any(|dir| paths::is_within_root(&target, &paths::normalize_for_compare(&dir)));

    if is_known_install || has_crystaltides_install_marker(&target) {
        return Ok(target);
    }
    Err("Ruta no autorizada para desinstalación: debe residir dentro del directorio de CrystalTides.".to_string())
}

/// Quita la instalación y deja programado el borrado del propio programa (`bin/`) para cuando se
/// cierre. Las dos cosas comparten una sola autorización: la primera elimina `.installed.json` y
/// el registro, que es lo que acredita una carpeta personalizada, y volver a comprobarlo después
/// la rechazaría.
fn perform_self_uninstall_sync(
    target_dir: &str,
    remove_user_data: Option<bool>,
    on_step: OnStep,
) -> Result<(), String> {
    let path = paths::require_absolute_path(target_dir)?;
    let verified_dir = is_authorized_uninstall_target(&path)?;
    let remove_all = remove_user_data.unwrap_or(false);
    sys::unregister_system_app(&verified_dir, remove_all, on_step)?;
    sys::schedule_self_deletion(&verified_dir)
}

#[tauri::command]
async fn perform_self_uninstall(
    app: tauri::AppHandle,
    target_dir: String,
    remove_user_data: Option<bool>,
) -> Result<(), SetupError> {
    run_setup(app, move |on_step| {
        perform_self_uninstall_sync(&target_dir, remove_user_data, on_step)
    })
    .await
}

#[tauri::command]
fn close_app(window: tauri::Window) {
    let _ = window.close();
}

fn chrono_now() -> String {
    logger::format_timestamp()
}

#[tauri::command]
fn log_frontend(msg: String, level: Option<String>) {
    let lvl = level.unwrap_or_else(|| "INFO".to_string());
    logger::log(&lvl, "Frontend", &msg);
}

#[tauri::command]
async fn get_launcher_logs(max_lines: Option<usize>) -> Result<String, String> {
    tokio::task::spawn_blocking(move || logger::get_launcher_logs(max_lines))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn get_minecraft_logs(max_lines: Option<usize>) -> Result<String, String> {
    tokio::task::spawn_blocking(move || logger::get_minecraft_logs(max_lines))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn open_logs_folder(app: tauri::AppHandle) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let dir = logger::get_logs_directory();
    if !dir.exists() {
        let _ = std::fs::create_dir_all(&dir);
    }
    let path_str = dir.to_string_lossy().to_string();
    app.opener()
        .open_path(path_str, None::<&str>)
        .map_err(|e| format!("Error abriendo carpeta de logs: {e}"))
}

#[tauri::command]
fn get_home_dir() -> Option<String> {
    dirs::home_dir().map(|path| path.to_string_lossy().to_string())
}

fn validate_safe_file_path(path_str: &str) -> Result<PathBuf, String> {
    paths::validate_safe_file_path(path_str)
}

#[tauri::command]
async fn read_text_file(path: String) -> Result<String, error::AppError> {
    tokio::task::spawn_blocking(move || {
        let safe_path = validate_safe_file_path(&path).map_err(error::AppError::security)?;
        std::fs::read_to_string(safe_path).map_err(error::AppError::io)
    })
    .await
    .map_err(|e| error::AppError::io(e.to_string()))?
}

#[tauri::command]
async fn write_text_file(path: String, content: String) -> Result<(), error::AppError> {
    tokio::task::spawn_blocking(move || {
        let safe_path = validate_safe_file_path(&path).map_err(error::AppError::security)?;
        if let Some(parent) = safe_path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        std::fs::write(safe_path, content).map_err(error::AppError::io)
    })
    .await
    .map_err(|e| error::AppError::io(e.to_string()))?
}

#[tauri::command]
async fn file_exists(path: String) -> bool {
    tokio::task::spawn_blocking(move || {
        if let Ok(safe_path) = validate_safe_file_path(&path) {
            safe_path.exists()
        } else {
            false
        }
    })
    .await
    .unwrap_or(false)
}

#[tauri::command]
async fn delete_file(path: String) -> Result<(), error::AppError> {
    tokio::task::spawn_blocking(move || {
        let safe_path = validate_safe_file_path(&path).map_err(error::AppError::security)?;
        if safe_path.exists() {
            std::fs::remove_file(safe_path).map_err(error::AppError::io)?;
        }
        Ok(())
    })
    .await
    .map_err(|e| error::AppError::io(e.to_string()))?
}

#[tauri::command]
async fn download_single_file(
    client: tauri::State<'_, reqwest::Client>,
    url: String,
    output_path: String,
    expected_sha1: Option<String>,
    expected_sha256: Option<String>,
) -> Result<(), error::AppError> {
    let safe_path = validate_safe_file_path(&output_path).map_err(error::AppError::security)?;
    let safe_url = network::validate_allowed_https_url(&url).map_err(error::AppError::security)?;
    let expected = if let Some(h) = expected_sha256 {
        downloader::ExpectedHash::Sha256(h)
    } else if let Some(h) = expected_sha1 {
        downloader::ExpectedHash::Sha1(h)
    } else {
        downloader::ExpectedHash::None
    };

    downloader::download_verified(&client, safe_url.as_str(), &safe_path, &expected, false)
        .await
        .map_err(error::AppError::network)
}

pub fn resolve_classpath_sync(
    game_dir: &str,
    home_dir: &str,
    version_id: &str,
    mc_version: &str,
    lib_rel_paths: &[String],
) -> String {
    use std::collections::HashSet;
    let mut cp_entries: Vec<String> = Vec::new();
    let mut seen_canonical: HashSet<String> = HashSet::new();

    let game_path = Path::new(game_dir);
    let home_path = Path::new(home_dir);

    #[cfg(target_os = "windows")]
    let mc_home = home_path.join("AppData/Roaming/.minecraft");
    #[cfg(target_os = "macos")]
    let mc_home = home_path.join("Library/Application Support/minecraft");
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    let mc_home = home_path.join(".minecraft");

    let mc_home_libs = mc_home.join("libraries");
    let mc_home_versions = mc_home.join("versions");

    let mut add_if_exists = |candidate: PathBuf| {
        if candidate.is_file() {
            if let Ok(meta) = candidate.metadata() {
                if meta.len() < 22 {
                    crate::logger::log(
                        "WARN",
                        "Classpath",
                        &format!(
                            "Omitiendo archivo JAR vacío o corrupto (< 22 bytes) en classpath: {:?}",
                            candidate
                        ),
                    );
                    let _ = std::fs::remove_file(&candidate);
                    return;
                }
            }

            let canonical_key = candidate
                .canonicalize()
                .map(|p| p.to_string_lossy().to_lowercase())
                .unwrap_or_else(|_| candidate.to_string_lossy().to_lowercase());

            if !seen_canonical.contains(&canonical_key) {
                seen_canonical.insert(canonical_key);
                #[cfg(target_os = "windows")]
                let entry_str = candidate.to_string_lossy().replace('/', "\\");
                #[cfg(not(target_os = "windows"))]
                let entry_str = candidate.to_string_lossy().to_string();

                cp_entries.push(entry_str);
            }
        }
    };

    // 1. Mod Loader jar if exists
    if version_id != mc_version {
        add_if_exists(
            game_path
                .join("versions")
                .join(version_id)
                .join(format!("{}.jar", version_id)),
        );
        add_if_exists(
            home_path
                .join(".crystaltides/versions")
                .join(version_id)
                .join(format!("{}.jar", version_id)),
        );
        add_if_exists(
            mc_home_versions
                .join(version_id)
                .join(format!("{}.jar", version_id)),
        );
    }

    // 2. Base Vanilla jar
    add_if_exists(
        game_path
            .join("versions")
            .join(mc_version)
            .join(format!("{}.jar", mc_version)),
    );
    add_if_exists(
        home_path
            .join(".crystaltides/versions")
            .join(mc_version)
            .join(format!("{}.jar", mc_version)),
    );
    add_if_exists(
        mc_home_versions
            .join(mc_version)
            .join(format!("{}.jar", mc_version)),
    );

    // 3. Libraries
    let crystal_libs = home_path.join(".crystaltides/libraries");
    for rel in lib_rel_paths {
        let clean_rel = rel.replace('\\', "/");
        // Los candidatos de < 22 bytes se borran: una ruta que saliera de libraries/ no puede
        // llegar a add_if_exists
        let rel_path = Path::new(&clean_rel);
        if rel_path.has_root()
            || rel_path
                .components()
                .any(|c| !matches!(c, std::path::Component::Normal(_)))
        {
            continue;
        }
        let p1 = game_path.join("libraries").join(Path::new(&clean_rel));
        if p1.is_file() {
            add_if_exists(p1);
        } else {
            let p_crystal = crystal_libs.join(Path::new(&clean_rel));
            if p_crystal.is_file() {
                add_if_exists(p_crystal);
            } else {
                let p2 = mc_home_libs.join(Path::new(&clean_rel));
                if p2.is_file() {
                    add_if_exists(p2);
                }
            }
        }
    }

    let separator = if cfg!(target_os = "windows") {
        ";"
    } else {
        ":"
    };
    cp_entries.join(separator)
}

/// El frontend sigue enviando `homeDir`, pero se ignora: el home lo resuelve el backend, para
/// que no se pueda apuntar la búsqueda (y el borrado de jars vacíos) a otra carpeta.
#[tauri::command]
async fn resolve_classpath(
    game_dir: String,
    version_id: String,
    mc_version: String,
    lib_rel_paths: Vec<String>,
) -> Result<String, String> {
    let game_dir = paths::validate_game_dir(&game_dir)?;
    paths::SafeId::parse(version_id.as_str())?;
    paths::SafeId::parse(mc_version.as_str())?;
    let home_dir = dirs::home_dir().ok_or("No se pudo resolver el directorio personal.")?;
    tokio::task::spawn_blocking(move || {
        resolve_classpath_sync(
            &game_dir.to_string_lossy(),
            &home_dir.to_string_lossy(),
            &version_id,
            &mc_version,
            &lib_rel_paths,
        )
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
async fn launch_minecraft(
    app_handle: tauri::AppHandle,
    java_path: String,
    args: Vec<String>,
    game_dir: String,
    profile_id: Option<String>,
    pre_launch_command: Option<String>,
    wrapper_command: Option<String>,
    post_exit_command: Option<String>,
    environment_variables: Option<String>,
) -> Result<u32, String> {
    tokio::task::spawn_blocking(move || {
        paths::validate_game_dir(&game_dir)?;
        version_manager::cleanup_installer_artifacts(Path::new(&game_dir));

        let (trusted_pre, trusted_wrap, trusted_post, trusted_env) =
            if let Some(ref pid) = profile_id {
                if let Ok(profiles) = db::get_profiles_sync() {
                    if let Some(prof) = profiles.into_iter().find(|p| p.id == *pid) {
                        (
                            prof.pre_launch_command.or(pre_launch_command),
                            prof.wrapper_command.or(wrapper_command),
                            prof.post_exit_command.or(post_exit_command),
                            prof.environment_variables.or(environment_variables),
                        )
                    } else {
                        (
                            pre_launch_command,
                            wrapper_command,
                            post_exit_command,
                            environment_variables,
                        )
                    }
                } else {
                    (
                        pre_launch_command,
                        wrapper_command,
                        post_exit_command,
                        environment_variables,
                    )
                }
            } else {
                (
                    pre_launch_command,
                    wrapper_command,
                    post_exit_command,
                    environment_variables,
                )
            };

        process_manager::launch_minecraft_process(
            app_handle,
            java_path,
            args,
            game_dir,
            trusted_pre,
            trusted_wrap,
            trusted_post,
            trusted_env,
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn kill_minecraft() -> Result<bool, String> {
    process_manager::kill_minecraft_process()
}

#[tauri::command]
fn is_game_running() -> bool {
    process_manager::is_game_running()
}

#[tauri::command]
async fn install_java_runtime(
    app_handle: tauri::AppHandle,
    version: i32,
    install_dir: String,
    distribution: Option<String>,
) -> Result<String, String> {
    use tauri::Emitter;
    // Se borran y recrean `java-N/` y `.temp/` dentro: tiene que ser una carpeta autorizada
    let install_path = paths::validate_game_dir(&install_dir)?;
    let version =
        u8::try_from(version).map_err(|_| format!("Versión de Java inválida: {}", version))?;
    let app_clone = app_handle.clone();
    let path = java_manager::download_and_install_java(
        version,
        &install_path,
        distribution.as_deref(),
        move |progress_payload| {
            let _ = app_clone.emit("java-install-progress", &progress_payload);
        },
    )
    .await?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
async fn check_java_status(install_dir: String) -> Option<String> {
    tokio::task::spawn_blocking(move || {
        java_manager::find_java_binary(std::path::Path::new(&install_dir))
            .map(|path| path.to_string_lossy().to_string())
    })
    .await
    .ok()
    .flatten()
}

#[tauri::command]
async fn find_system_java(major_version: u32) -> Option<String> {
    tokio::task::spawn_blocking(move || {
        java_manager::resolve(None, Some(major_version))
            .ok()
            .map(|path| path.to_string_lossy().to_string())
    })
    .await
    .ok()
    .flatten()
}

#[tauri::command]
async fn http_post(
    client: tauri::State<'_, reqwest::Client>,
    url: String,
    headers: HashMap<String, String>,
    body: String,
) -> Result<String, error::AppError> {
    let safe_url = network::validate_allowed_https_url(&url).map_err(error::AppError::security)?;
    let mut req = client.post(safe_url.as_str());
    for (key, val) in headers {
        req = req.header(key, val);
    }
    let res = req
        .body(body)
        .send()
        .await
        .map_err(|e| error::AppError::network(e.to_string()))?;
    let status = res.status();
    let text = res
        .text()
        .await
        .map_err(|e| error::AppError::network(e.to_string()))?;
    if !status.is_success() {
        return Err(error::AppError::network(format!(
            "HTTP {}: {}",
            status, text
        )));
    }
    Ok(text)
}

#[tauri::command]
async fn http_get(
    client: tauri::State<'_, reqwest::Client>,
    url: String,
    headers: HashMap<String, String>,
) -> Result<String, error::AppError> {
    let safe_url = network::validate_allowed_https_url(&url).map_err(error::AppError::security)?;
    let mut req = client.get(safe_url.as_str());
    for (key, val) in headers {
        req = req.header(key, val);
    }
    let res = req
        .send()
        .await
        .map_err(|e| error::AppError::network(e.to_string()))?;
    let status = res.status();
    let text = res
        .text()
        .await
        .map_err(|e| error::AppError::network(e.to_string()))?;
    if !status.is_success() {
        return Err(error::AppError::network(format!(
            "HTTP {}: {}",
            status, text
        )));
    }
    Ok(text)
}

#[tauri::command]
async fn http_put(
    client: tauri::State<'_, reqwest::Client>,
    url: String,
    headers: HashMap<String, String>,
    body: String,
) -> Result<String, error::AppError> {
    let safe_url = network::validate_allowed_https_url(&url).map_err(error::AppError::security)?;
    let mut req = client.put(safe_url.as_str());
    for (key, val) in headers {
        req = req.header(key, val);
    }
    let res = req
        .body(body)
        .send()
        .await
        .map_err(|e| error::AppError::network(e.to_string()))?;
    let status = res.status();
    let text = res
        .text()
        .await
        .map_err(|e| error::AppError::network(e.to_string()))?;
    if !status.is_success() {
        return Err(error::AppError::network(format!(
            "HTTP {}: {}",
            status, text
        )));
    }
    Ok(text)
}

#[tauri::command]
async fn http_delete(
    client: tauri::State<'_, reqwest::Client>,
    url: String,
    headers: HashMap<String, String>,
) -> Result<String, error::AppError> {
    let safe_url = network::validate_allowed_https_url(&url).map_err(error::AppError::security)?;
    let mut req = client.delete(safe_url.as_str());
    for (key, val) in headers {
        req = req.header(key, val);
    }
    let res = req
        .send()
        .await
        .map_err(|e| error::AppError::network(e.to_string()))?;
    let status = res.status();
    let text = res
        .text()
        .await
        .map_err(|e| error::AppError::network(e.to_string()))?;
    if !status.is_success() {
        return Err(error::AppError::network(format!(
            "HTTP {}: {}",
            status, text
        )));
    }
    Ok(text)
}

#[tauri::command]
async fn get_installed_minecraft_versions() -> Vec<String> {
    tokio::task::spawn_blocking(version_manager::get_installed_versions)
        .await
        .unwrap_or_default()
}

#[tauri::command]
async fn read_block_textures() -> std::collections::HashMap<String, String> {
    tokio::task::spawn_blocking(block_textures::read_block_textures)
        .await
        .unwrap_or_default()
}

#[tauri::command]
async fn read_mod_icons(
    target_dir: String,
) -> Result<std::collections::HashMap<String, String>, String> {
    tokio::task::spawn_blocking(move || mod_icons::read_mod_icons(&target_dir))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn prepare_minecraft_version(version_id: String, game_dir: String) -> Result<String, String> {
    agent::validate_game_dir(&game_dir)?;
    // Se usa como nombre de carpeta y de archivo dentro de versions/
    paths::SafeId::parse(version_id.as_str())?;
    version_manager::cleanup_installer_artifacts(Path::new(&game_dir));
    version_manager::prepare_version(&version_id, &game_dir).await
}

#[tauri::command]
async fn cleanup_installer_cache(game_dir: String) {
    // Borra archivos del directorio: si no es una carpeta autorizada no se toca nada
    if agent::validate_game_dir(&game_dir).is_err() {
        return;
    }
    let _ = tokio::task::spawn_blocking(move || {
        version_manager::cleanup_installer_artifacts(Path::new(&game_dir));
    })
    .await;
}

#[tauri::command]
async fn install_mod_loader(
    loader_type: String,
    loader_version: String,
    mc_version: String,
    game_dir: String,
    java_path: String,
) -> Result<String, String> {
    agent::validate_game_dir(&game_dir)?;
    // Acaban en nombres de archivo (p. ej. `neoforge-<versión>-installer.jar`) y en rutas
    paths::SafeId::parse(mc_version.as_str())?;
    if !loader_version.trim().is_empty() {
        paths::SafeId::parse(loader_version.as_str())?;
    }
    version_manager::install_mod_loader(
        &loader_type,
        &loader_version,
        &mc_version,
        &game_dir,
        &java_path,
    )
    .await
}

#[tauri::command]
async fn scan_external_instances() -> Vec<importer::ImportableInstance> {
    tokio::task::spawn_blocking(importer::scan_all_external_instances)
        .await
        .unwrap_or_default()
}

#[tauri::command]
async fn inspect_custom_instance_dir(path: String) -> Result<importer::ImportableInstance, String> {
    tokio::task::spawn_blocking(move || importer::inspect_custom_instance_dir(&path))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn pick_instance_folder(app: tauri::AppHandle) -> Result<Option<String>, String> {
    tokio::task::spawn_blocking(move || {
        use tauri_plugin_dialog::DialogExt;
        app.dialog()
            .file()
            .blocking_pick_folder()
            .map(|p| p.to_string())
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
async fn import_minecraft_options(target_game_dir: String) -> Result<Vec<String>, String> {
    paths::validate_safe_file_path(&target_game_dir)?;
    tokio::task::spawn_blocking(move || {
        importer::copy_minecraft_settings_to_instance(&target_game_dir)
    })
    .await
    .map_err(|e| e.to_string())?
}

pub fn is_valid_instance_id(id: &str) -> bool {
    let trimmed = id.trim();
    !trimmed.is_empty()
        && trimmed.len() <= 64
        && trimmed
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
}

pub fn delete_instance_dir_sync(instance_id: &str) -> Result<(), String> {
    let trimmed = instance_id.trim();
    if !is_valid_instance_id(trimmed) {
        return Err("Identificador de instancia inválido o inseguro.".to_string());
    }

    let instances_root = paths::get_launcher_instances_dir();
    let target_dir = instances_root.join(trimmed);

    if target_dir == instances_root || !target_dir.starts_with(&instances_root) {
        return Err(
            "La ruta calculada no reside dentro del directorio de instancias del launcher."
                .to_string(),
        );
    }

    if target_dir.exists() {
        fs::remove_dir_all(&target_dir).map_err(|e| {
            format!(
                "Error eliminando directorio de instancia {:?}: {}",
                target_dir, e
            )
        })?;
        logger::log(
            "INFO",
            "InstanceManager",
            &format!(
                "Directorio de instancia eliminado exitosamente: {:?}",
                target_dir
            ),
        );
    }

    Ok(())
}

#[tauri::command]
async fn delete_instance_dir(instance_id: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || delete_instance_dir_sync(&instance_id))
        .await
        .map_err(|e| e.to_string())?
}

fn parse_oauth_query(
    url: &tauri::Url,
    expected_state: Option<&str>,
) -> Option<Result<String, String>> {
    let url_str = url.as_str();
    let is_callback = url_str.starts_with("https://login.live.com/oauth20_desktop.srf")
        || url_str.starts_with("https://crystaltidessmp.net/ms-callback.html")
        || (cfg!(debug_assertions)
            && url_str.starts_with("http://localhost:5173/ms-callback.html"));

    if !is_callback || url.query().is_none() {
        return None;
    }

    let mut code = None;
    let mut error = None;
    let mut returned_state = None;

    for (k, v) in url.query_pairs() {
        if k == "code" {
            code = Some(v.into_owned());
        } else if k == "error" {
            error = Some(v.into_owned());
        } else if k == "state" {
            returned_state = Some(v.into_owned());
        }
    }

    if let Some(err) = error {
        return Some(Err(format!("Error de Microsoft: {}", err)));
    }

    if let Some(expected) = expected_state {
        if returned_state.as_deref() != Some(expected) {
            return Some(Err(
                "Violación de integridad OAuth: discrepancia de state (posible ataque CSRF)"
                    .to_string(),
            ));
        }
    }

    code.map(Ok)
}

#[tauri::command]
async fn open_microsoft_auth_window(
    app_handle: tauri::AppHandle,
    code_challenge: Option<String>,
    state: Option<String>,
) -> Result<String, String> {
    use std::sync::{Arc, Mutex};
    use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
    use tokio::sync::oneshot;

    if let Some(existing) = app_handle.get_webview_window("microsoft-login-window") {
        let _ = existing.destroy();
    }

    let effective_state = state.unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
    let mut parsed_auth_url =
        tauri::Url::parse("https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize")
            .map_err(|e| format!("URL base de autenticación inválida: {}", e))?;
    {
        let mut pairs = parsed_auth_url.query_pairs_mut();
        pairs
            .append_pair("client_id", "3974b918-cd84-4d60-8955-2ad65234d16b")
            .append_pair("response_type", "code")
            .append_pair("redirect_uri", "https://login.live.com/oauth20_desktop.srf")
            .append_pair("scope", "XboxLive.SignIn XboxLive.offline_access")
            .append_pair("prompt", "select_account")
            .append_pair("state", &effective_state);
        if let Some(ref challenge) = code_challenge {
            pairs
                .append_pair("code_challenge", challenge)
                .append_pair("code_challenge_method", "S256");
        }
    }

    let (tx, rx) = oneshot::channel::<Result<String, String>>();
    let tx_mutex = Arc::new(Mutex::new(Some(tx)));
    let tx_nav = tx_mutex.clone();
    let expected_state = effective_state.clone();

    let window = WebviewWindowBuilder::new(
        &app_handle,
        "microsoft-login-window",
        WebviewUrl::External(parsed_auth_url),
    )
    .title("CrystalTides Lite - Iniciar sesión con Microsoft")
    .inner_size(520.0, 680.0)
    .resizable(false)
    .always_on_top(true)
    .on_navigation(move |url| {
        if let Some(auth_result) = parse_oauth_query(url, Some(&expected_state)) {
            let mut lock = tx_nav.lock().unwrap_or_else(|e| e.into_inner());
            if let Some(sender) = lock.take() {
                let _ = sender.send(auth_result);
            }
            return false;
        }
        true
    })
    .build()
    .map_err(|e| format!("Error creando ventana de autenticación: {}", e))?;

    let window_clone = window.clone();
    let tx_close = tx_mutex.clone();
    window.on_window_event(move |event| {
        if let tauri::WindowEvent::CloseRequested { .. } = event {
            let mut lock = tx_close.lock().unwrap_or_else(|e| e.into_inner());
            if let Some(sender) = lock.take() {
                let _ = sender.send(Err(
                    "El usuario cerró la ventana de inicio de sesión.".to_string()
                ));
            }
        }
    });

    let code_res = rx
        .await
        .map_err(|_| "La ventana de inicio de sesión se cerró inesperadamente.".to_string())?;
    let _ = window_clone.destroy();

    code_res
}

#[derive(serde::Serialize, Clone, Debug)]
pub struct AppUpdateInfo {
    pub available: bool,
    #[serde(rename = "currentVersion")]
    pub current_version: String,
    pub version: Option<String>,
    pub body: Option<String>,
    pub date: Option<String>,
}

#[tauri::command]
async fn check_app_update(app: tauri::AppHandle) -> Result<AppUpdateInfo, String> {
    use tauri_plugin_updater::UpdaterExt;
    let current_version = app.package_info().version.to_string();
    let updater = app.updater().map_err(|e| e.to_string())?;

    match updater.check().await {
        Ok(Some(update)) => {
            logger::log(
                "INFO",
                "AutoUpdater",
                &format!("Actualización disponible: v{}", update.version),
            );
            Ok(AppUpdateInfo {
                available: true,
                current_version,
                version: Some(update.version.clone()),
                body: update.body.clone(),
                date: update.date.map(|d| d.to_string()),
            })
        }
        Ok(None) => {
            logger::log(
                "INFO",
                "AutoUpdater",
                "El launcher se encuentra en la versión más reciente.",
            );
            Ok(AppUpdateInfo {
                available: false,
                current_version,
                version: None,
                body: None,
                date: None,
            })
        }
        Err(e) => {
            logger::log(
                "WARN",
                "AutoUpdater",
                &format!("Check de actualización omitido o no disponible: {}", e),
            );
            Err(e.to_string())
        }
    }
}

#[tauri::command]
async fn apply_app_update(app: tauri::AppHandle) -> Result<(), String> {
    use tauri_plugin_updater::UpdaterExt;
    let updater = app.updater().map_err(|e| e.to_string())?;
    let update = updater.check().await.map_err(|e| e.to_string())?;

    if let Some(update) = update {
        update
            .download_and_install(
                |downloaded, total| {
                    println!(
                        "[AutoUpdater] Progress: downloaded {} of {:?}",
                        downloaded, total
                    );
                },
                || {
                    println!("[AutoUpdater] Download finished, applying binary...");
                },
            )
            .await
            .map_err(|e| format!("Error instalando actualización: {}", e))?;

        app.restart();
    }
    Ok(())
}

#[tauri::command]
async fn pick_install_directory(
    app: tauri::AppHandle,
    title: String,
    current_dir: Option<String>,
) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let (tx, rx) = tokio::sync::oneshot::channel();
    let mut builder = app.dialog().file().set_title(title);
    if let Some(ref dir) = current_dir {
        builder = builder.set_directory(dir);
    }
    builder.pick_folder(move |folder| {
        let _ = tx.send(folder.map(|f| f.to_string()));
    });
    rx.await.map_err(|e| e.to_string())
}

#[tauri::command]
fn restart_app(app: tauri::AppHandle) {
    app.restart();
}

static SHARED_HTTP_CLIENT: std::sync::OnceLock<reqwest::Client> = std::sync::OnceLock::new();

const HTTP_CONNECT_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(15);
/// Sin timeout total: una descarga grande (runtime de Java) en una conexión lenta es legítima.
/// El de lectura se reinicia con cada lectura, así que solo corta conexiones que se quedan colgadas.
const HTTP_READ_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(30);

fn make_safe_redirect_policy() -> reqwest::redirect::Policy {
    reqwest::redirect::Policy::custom(|attempt| {
        if attempt.previous().len() >= 10 {
            return attempt.error("Demasiadas redirecciones consecutivas.");
        }
        let next_url = attempt.url();
        if let Err(e) = crate::network::validate_allowed_https_url(next_url.as_str()) {
            return attempt.error(format!("Redirección abortada por seguridad: {e}"));
        }
        attempt.follow()
    })
}

fn build_http_client(
    connect_timeout: std::time::Duration,
    read_timeout: std::time::Duration,
) -> reqwest::Client {
    reqwest::Client::builder()
        .user_agent("CrystalTides-Launcher-Lite")
        .tcp_keepalive(std::time::Duration::from_secs(60))
        .connect_timeout(connect_timeout)
        .read_timeout(read_timeout)
        .redirect(make_safe_redirect_policy())
        .build()
        .unwrap_or_else(|e| {
            logger::log(
                "ERROR",
                "Network",
                &format!("Error construyendo cliente HTTP principal: {e}; aplicando política fail-closed."),
            );
            reqwest::Client::builder()
                .redirect(reqwest::redirect::Policy::none())
                .connect_timeout(connect_timeout)
                .read_timeout(read_timeout)
                .build()
                .unwrap_or_default()
        })
}

pub fn get_shared_http_client() -> &'static reqwest::Client {
    SHARED_HTTP_CLIENT.get_or_init(|| build_http_client(HTTP_CONNECT_TIMEOUT, HTTP_READ_TIMEOUT))
}

/// `QuietUninstallString` del registro: `"<exe>" --uninstall --silent`.
fn is_silent_uninstall(args: &[String]) -> bool {
    let has = |flags: &[&str]| {
        args.iter()
            .skip(1)
            .any(|arg| flags.iter().any(|flag| arg.eq_ignore_ascii_case(flag)))
    };
    has(&["--uninstall", "-u"]) && has(&["--silent"])
}

/// Desinstalación sin ventana con los mismos valores por defecto que `UninstallerView`:
/// conserva los datos del usuario y programa el borrado de `bin/` al salir.
fn run_silent_uninstall() -> i32 {
    let current_exe = std::env::current_exe().unwrap_or_default();
    let install_dir = resolve_install_dir(&current_exe);
    if !sys::is_app_installed(&install_dir) {
        logger::log(
            "WARN",
            "Uninstall",
            &format!(
                "Desinstalación silenciosa: no hay instalación en {:?}",
                install_dir
            ),
        );
        return 1;
    }

    let dir = install_dir.to_string_lossy().to_string();
    match perform_self_uninstall_sync(&dir, Some(false), &|_| ()) {
        Ok(()) => {
            logger::log(
                "INFO",
                "Uninstall",
                &format!("Desinstalación silenciosa completada en {:?}", install_dir),
            );
            0
        }
        Err(e) => {
            logger::log(
                "ERROR",
                "Uninstall",
                &format!("Desinstalación silenciosa fallida: {}", e),
            );
            1
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let args: Vec<String> = std::env::args().collect();
    if self_update::is_update_handoff(&args) {
        // Termina el proceso si el traspaso tuvo éxito; si no, se sigue con el arranque normal
        // (el nombre temporal contiene "installer", así que se ofrece reinstalar).
        self_update::perform_update_handoff();
    }
    if is_silent_uninstall(&args) {
        std::process::exit(run_silent_uninstall());
    }

    let http_client = get_shared_http_client().clone();

    if let Err(e) = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(http_client)
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                if window.label() == "main" && process_manager::is_game_running() {
                    logger::log(
                        "INFO",
                        "App",
                        "Launcher cerrado con Minecraft activo: el juego sigue en ejecución.",
                    );
                }
            }
        })
        .setup(|app| {
            use tauri::Manager;
            logger::init();
            logger::log("INFO", "App", "CrystalTides Launcher backend inicializado.");
            let db_state = db::init_managed_db().map_err(Box::<dyn std::error::Error>::from)?;
            app.manage(db_state);
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                let _ = agent::start_game_ipc_server(handle).await;
            });
            let boot_ctx = get_boot_context();
            if let Some(window) = app.get_webview_window("main") {
                if boot_ctx.mode == BootMode::Install || boot_ctx.mode == BootMode::Uninstall {
                    let size = tauri::LogicalSize::new(720.0, 440.0);
                    // El mínimo de `tauri.conf.json` es mayor y no dejaría encogerla.
                    let _ = window.set_min_size(Some(size));
                    let _ = window.set_size(size);
                    let _ = window.set_resizable(false);
                } else {
                    let _ = window.set_size(tauri::Size::Logical(tauri::LogicalSize {
                        width: 1280.0,
                        height: 720.0,
                    }));
                    let _ = window.set_resizable(true);
                }
                let _ = window.center();
                let _ = window.show();
                let _ = window.set_focus();
                let _ = window.unminimize();
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_boot_context,
            pick_install_directory,
            perform_self_install,
            launch_installed_app,
            perform_self_uninstall,
            close_app,
            restart_app,
            check_app_update,
            apply_app_update,
            log_frontend,
            get_launcher_logs,
            get_minecraft_logs,
            open_logs_folder,
            get_home_dir,
            read_text_file,
            write_text_file,
            file_exists,
            delete_file,
            download_single_file,
            launch_minecraft,
            kill_minecraft,
            is_game_running,
            check_java_status,
            find_system_java,
            install_java_runtime,
            http_post,
            http_get,
            http_put,
            http_delete,
            open_microsoft_auth_window,
            get_installed_minecraft_versions,
            read_block_textures,
            read_mod_icons,
            prepare_minecraft_version,
            install_mod_loader,
            cleanup_installer_cache,
            resolve_classpath,
            hardware::detect_hardware_profile,
            gpu_preset::detect_gpu_profile,
            agent::prepare_crystal_agent,
            agent::deploy_crystaltides_boost,
            agent::remove_crystaltides_boost,
            agent::get_agent_jvm_args,
            agent::get_agent_benchmark_status,
            agent::start_game_ipc_server,
            mod_sync::download_mods_parallel,
            mod_sync::sync_mods,
            mod_sync::list_instance_mods,
            mod_sync::toggle_instance_mod,
            mod_sync::delete_instance_mod,
            mod_sync::open_folder,
            mod_sync::ensure_servers_dat,
            discord_rpc::set_discord_presence,
            discord_rpc::clear_discord_presence,
            nbt_manager::read_servers_dat,
            nbt_manager::save_servers_dat,
            nbt_manager::list_singleplayer_saves,
            db::db_get_profiles,
            db::db_save_profile,
            db::db_delete_profile,
            db::db_get_accounts,
            db::db_save_account,
            db::db_delete_account,
            db::db_set_active_account,
            crash_doctor::analyze_latest_crash,
            crash_doctor::fix_offending_mod,
            crash_doctor::enable_offending_mod,
            crash_doctor::reset_options_txt,
            delta_patch::apply_binary_patch,
            scan_external_instances,
            inspect_custom_instance_dir,
            pick_instance_folder,
            delete_instance_dir,
            import_minecraft_options
        ])
        .run(tauri::generate_context!())
    {
        eprintln!("error while running tauri application: {}", e);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fake_installed_dir() -> tempfile::TempDir {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join(".installed.json"), r#"{"installed":true}"#).unwrap();
        dir
    }

    #[test]
    fn test_is_silent_uninstall_matches_registry_quiet_uninstall_string() {
        let args = |list: &[&str]| list.iter().map(|s| s.to_string()).collect::<Vec<_>>();
        assert!(is_silent_uninstall(&args(&[
            "C:\\x\\bin\\CrystalTidesLauncher.exe",
            "--uninstall",
            "--silent"
        ])));
        assert!(is_silent_uninstall(&args(&[
            "launcher.exe",
            "-u",
            "--SILENT"
        ])));
        // Sin --silent sigue siendo el asistente con UI
        assert!(!is_silent_uninstall(&args(&[
            "launcher.exe",
            "--uninstall"
        ])));
        assert!(!is_silent_uninstall(&args(&["launcher.exe", "--silent"])));
    }

    #[test]
    fn test_pick_install_dir_explicit_home_never_falls_back_to_registry() {
        let isolated_home = tempfile::tempdir().unwrap(); // aún no instalado
        let registered = fake_installed_dir();
        let exe = registered
            .path()
            .join("bin")
            .join("CrystalTidesLauncher.exe");

        let picked = pick_install_dir(
            isolated_home.path().to_path_buf(),
            true,
            || Some(registered.path().to_path_buf()),
            &exe,
        );
        assert_eq!(picked, isolated_home.path());
    }

    #[test]
    fn test_pick_install_dir_without_explicit_home_uses_registered_install() {
        let default_dir = tempfile::tempdir().unwrap(); // ~/.crystaltides sin instalar
        let registered = fake_installed_dir();
        let exe = std::env::temp_dir().join("CrystalTides-Setup.exe");

        let picked = pick_install_dir(
            default_dir.path().to_path_buf(),
            false,
            || Some(registered.path().to_path_buf()),
            &exe,
        );
        assert_eq!(picked, registered.path());

        let installed_default = fake_installed_dir();
        let picked = pick_install_dir(
            installed_default.path().to_path_buf(),
            false,
            || Some(registered.path().to_path_buf()),
            &exe,
        );
        assert_eq!(picked, installed_default.path());
    }

    #[test]
    fn test_chrono_now_dynamic_timestamp() {
        let ts = chrono_now();
        assert_ne!(ts, "2026-08-29T05:00:00Z");
        assert!(ts.contains('-'));
        assert!(ts.contains(':'));
    }

    #[test]
    fn test_validate_safe_file_path_rejects_relative_and_traversal() {
        assert!(validate_safe_file_path("relative/file.txt").is_err());
        assert!(validate_safe_file_path("../traversal.txt").is_err());
        assert!(validate_safe_file_path("").is_err());
    }

    #[test]
    fn test_validate_safe_file_path_rejects_unauthorized_system_paths() {
        #[cfg(target_os = "windows")]
        let forbidden = "C:/Windows/System32/drivers/etc/hosts";
        #[cfg(not(target_os = "windows"))]
        let forbidden = "/etc/shadow";

        let res = validate_safe_file_path(forbidden);
        assert!(
            res.is_err(),
            "Debe rechazar rutas arbitrarias del sistema fuera del ámbito de CrystalTides"
        );
    }

    #[test]
    fn test_validate_safe_file_path_allows_authorized_temp_dir() {
        let temp_dir = tempfile::tempdir().expect("create temp dir");
        let temp_file = temp_dir.path().join("crystaltides_test_file.txt");
        let path_str = temp_file.to_string_lossy().to_string();
        let validated = validate_safe_file_path(&path_str);
        assert!(
            validated.is_ok(),
            "Debe permitir archivos dentro del directorio temporal autorizado"
        );
    }

    #[test]
    fn test_default_install_dir_unification() {
        let default_dir = sys::get_default_install_dir().expect("Debe existir home_dir");
        assert!(
            default_dir.ends_with(".crystaltides") || std::env::var_os("CRYSTALTIDES_HOME").is_some(),
            "El directorio de instalación predeterminado debe ser ~/.crystaltides en todas las plataformas: {:?}",
            default_dir
        );
    }

    #[test]
    fn test_perform_self_uninstall_rejects_invalid_paths() {
        let uninstall = |dir: &str| perform_self_uninstall_sync(dir, None, &|_| ());
        assert!(uninstall("").is_err());

        #[cfg(target_os = "windows")]
        let bad_path = "C:/Windows/System32";
        #[cfg(not(target_os = "windows"))]
        let bad_path = "/etc";

        assert!(uninstall(bad_path).is_err());

        // Debe rechazar el home raíz directo o subcarpetas del usuario fuera de .crystaltides (ej: Desktop)
        if let Some(home) = dirs::home_dir() {
            let home_str = home.to_string_lossy().to_string();
            assert!(uninstall(&home_str).is_err());

            let desktop = home.join("Desktop").to_string_lossy().to_string();
            assert!(uninstall(&desktop).is_err());

            // Debe rechazar secuencias con '..' incluso si aparentan comenzar por .crystaltides
            let traversal_path = home
                .join(".crystaltides")
                .join("..")
                .join("Desktop")
                .to_string_lossy()
                .to_string();
            assert!(uninstall(&traversal_path).is_err());
        }
    }

    #[test]
    fn test_delete_instance_dir_rejects_unsafe_ids() {
        assert!(delete_instance_dir_sync("").is_err());
        assert!(delete_instance_dir_sync("   ").is_err());
        assert!(delete_instance_dir_sync(".").is_err());
        assert!(delete_instance_dir_sync("..").is_err());
        assert!(delete_instance_dir_sync("../escaped").is_err());
        assert!(delete_instance_dir_sync("inst/sub").is_err());
        assert!(delete_instance_dir_sync("inst\\sub").is_err());
        assert!(delete_instance_dir_sync("inst.dot").is_err());
        assert!(delete_instance_dir_sync(&"a".repeat(65)).is_err());
        assert!(is_valid_instance_id("valid-instance_123"));
        assert!(!is_valid_instance_id("."));
        assert!(!is_valid_instance_id(".."));
        assert!(!is_valid_instance_id("inst/sub"));
        assert!(!is_valid_instance_id("inst\\sub"));
    }

    #[test]
    fn test_is_authorized_uninstall_target_custom_dir() {
        let temp_dir =
            std::env::temp_dir().join(format!("ct_test_uninstall_{}", std::process::id()));
        let _ = fs::create_dir_all(&temp_dir);

        // 1. Sin .installed.json -> debe fallar
        assert!(is_authorized_uninstall_target(&temp_dir).is_err());

        // 2. Con .installed.json ajeno -> debe fallar
        let installed_file = temp_dir.join(".installed.json");
        let fake_meta = serde_json::json!({
            "productName": "Other Game",
            "version": "1.0.0"
        });
        fs::write(&installed_file, fake_meta.to_string()).unwrap();
        assert!(is_authorized_uninstall_target(&temp_dir).is_err());

        // 3. Con .installed.json de CrystalTides -> autorizado
        let valid_meta = serde_json::json!({
            "installed": true,
            "productName": "CrystalTides Launcher",
            "version": "0.1.0"
        });
        fs::write(&installed_file, valid_meta.to_string()).unwrap();
        assert!(is_authorized_uninstall_target(&temp_dir).is_ok());

        // Limpieza
        let _ = fs::remove_dir_all(&temp_dir);
    }

    #[tokio::test]
    async fn test_http_client_aborts_stalled_connection() {
        // Acepta la conexión y no responde nunca: sin read_timeout la petición quedaría colgada
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let server = std::thread::spawn(move || {
            let (_socket, _) = listener.accept().unwrap();
            std::thread::sleep(std::time::Duration::from_secs(3));
        });

        let client = build_http_client(
            std::time::Duration::from_secs(2),
            std::time::Duration::from_millis(200),
        );
        let started = std::time::Instant::now();
        let err = client
            .get(format!("http://{addr}/"))
            .send()
            .await
            .expect_err("la petición debe fallar por timeout");
        assert!(err.is_timeout(), "error inesperado: {err}");
        assert!(started.elapsed() < std::time::Duration::from_secs(2));
        server.join().unwrap();
    }

    #[test]
    fn test_validate_install_dir_requires_dedicated_dir() {
        assert!(validate_install_dir("").is_err());
        assert!(validate_install_dir("relativa").is_err());
        let home = dirs::home_dir().expect("home");
        assert!(validate_install_dir(&home.to_string_lossy()).is_err());
        assert!(validate_install_dir(&home.join(".crystaltides").to_string_lossy()).is_ok());
        if let Some(desktop) = dirs::desktop_dir() {
            assert!(validate_install_dir(&desktop.to_string_lossy()).is_err());
            assert!(validate_install_dir(&desktop.join("CrystalTides").to_string_lossy()).is_ok());
        }

        #[cfg(target_os = "windows")]
        {
            // Antes solo se comprobaba `C:\Windows` distinguiendo mayúsculas
            assert!(validate_install_dir(r"c:\windows\CrystalTides").is_err());
            let program_files = std::env::var("ProgramFiles").unwrap_or(r"C:\Program Files".into());
            assert!(validate_install_dir(&format!(r"{}\CrystalTides", program_files)).is_err());
        }
    }

    #[cfg(target_os = "windows")]
    #[test]
    #[serial_test::serial]
    #[allow(unsafe_code)]
    fn test_uninstall_target_rejects_system_dir_even_as_default_install() {
        // `canonicalize` devuelve `\\?\C:\Windows\...`, así que la lista negra anterior nunca
        // coincidía con una carpeta existente: con la instalación predeterminada apuntando a
        // System32 se autorizaba su desinstalación
        let system32 =
            std::path::PathBuf::from(std::env::var("SystemRoot").unwrap_or(r"C:\Windows".into()))
                .join("System32");
        unsafe {
            std::env::set_var("CRYSTALTIDES_HOME", &system32);
        }
        let result = is_authorized_uninstall_target(&system32);
        unsafe {
            std::env::remove_var("CRYSTALTIDES_HOME");
        }
        assert!(result.is_err());
    }

    #[test]
    fn test_resolve_classpath_skips_library_paths_outside_libraries() {
        let temp_dir = tempfile::tempdir().expect("create temp dir");
        let game_dir = temp_dir.path().join("game");
        fs::create_dir_all(game_dir.join("libraries")).expect("libraries");
        // Jar < 22 bytes fuera de libraries/: si la ruta relativa colara, se borraría
        let outside_jar = temp_dir.path().join("outside.jar");
        fs::write(&outside_jar, b"tiny").expect("write jar");

        let cp = resolve_classpath_sync(
            &game_dir.to_string_lossy(),
            &temp_dir.path().join("home").to_string_lossy(),
            "1.21.1",
            "1.21.1",
            &[
                "../outside.jar".to_string(),
                outside_jar.to_string_lossy().to_string(),
            ],
        );

        assert!(outside_jar.exists());
        assert!(!cp.contains("outside.jar"));
    }

    #[test]
    fn test_resolve_classpath_ignores_and_removes_zero_byte_jar() {
        let temp_dir = tempfile::tempdir().expect("create temp dir");
        let game_dir = temp_dir.path().join("game");
        let home_dir = temp_dir.path().join("home");
        let ver_dir = game_dir.join("versions").join("quilt-loader-test-1.21.1");
        fs::create_dir_all(&ver_dir).expect("create ver dir");

        // Crear un jar corrupto de 0 bytes
        let empty_jar = ver_dir.join("quilt-loader-test-1.21.1.jar");
        fs::write(&empty_jar, b"").expect("write empty jar");
        assert!(empty_jar.exists());

        // Crear un jar base válido (con tamaño >= 22 bytes)
        let base_ver_dir = game_dir.join("versions").join("1.21.1");
        fs::create_dir_all(&base_ver_dir).expect("create base ver dir");
        let valid_jar = base_ver_dir.join("1.21.1.jar");
        fs::write(&valid_jar, b"PK\x05\x0600000000000000000000").expect("write valid jar");

        let cp = resolve_classpath_sync(
            &game_dir.to_string_lossy(),
            &home_dir.to_string_lossy(),
            "quilt-loader-test-1.21.1",
            "1.21.1",
            &[],
        );

        // El jar vacío no debe estar en el classpath
        assert!(!cp.contains("quilt-loader-test-1.21.1.jar"));
        // El jar vacío debe haber sido eliminado del disco para auto-sanar
        assert!(!empty_jar.exists());
        // El jar base válido sí debe estar presente
        assert!(cp.contains("1.21.1.jar"));
    }

    #[test]
    fn test_parse_deep_link_arg_valid() {
        let args = vec![
            "launcher.exe".to_string(),
            "crystaltides://join?server=mc.crystaltidessmp.net&profile=default".to_string(),
        ];
        let target = parse_deep_link_arg(&args).expect("should parse deep link");
        assert_eq!(target.action, "join");
        assert_eq!(target.server.as_deref(), Some("mc.crystaltidessmp.net"));
        assert_eq!(target.profile.as_deref(), Some("default"));
        assert_eq!(
            target.raw_uri,
            "crystaltides://join?server=mc.crystaltidessmp.net&profile=default"
        );
    }

    #[test]
    fn test_parse_deep_link_arg_after_accented_path() {
        for user in ["Joaquín", "Agustín", "Nicolás"] {
            let exe = format!(r"C:\Users\{user}\AppData\Local\launcher.exe");
            assert!(parse_deep_link_arg(std::slice::from_ref(&exe)).is_none());

            let args = [exe, "crystaltides://join?profile=default".to_string()];
            let target = parse_deep_link_arg(&args).expect("should parse deep link");
            assert_eq!(target.action, "join");
        }
    }

    #[test]
    fn test_parse_deep_link_arg_with_port_and_case_insensitive() {
        let args = vec![
            "\"CRYSTALTIDES://launch?server=Play.CrystalTidesSMP.net:25565&profile=custom_profile_1\""
                .to_string(),
        ];
        let target = parse_deep_link_arg(&args).expect("should parse case-insensitive");
        assert_eq!(target.action, "launch");
        assert_eq!(
            target.server.as_deref(),
            Some("Play.CrystalTidesSMP.net:25565")
        );
        assert_eq!(target.profile.as_deref(), Some("custom_profile_1"));
    }

    #[test]
    fn test_parse_deep_link_arg_rejects_non_official_servers() {
        for server in [
            "play.server.com",
            "evilcrystaltidessmp.net",
            "crystaltidessmp.net.evil.com:25565",
            "127.0.0.1",
        ] {
            let args = vec![format!("crystaltides://join?server={server}")];
            assert!(
                parse_deep_link_arg(&args).is_none(),
                "{server} debe rechazarse"
            );
        }
        let apex = vec!["crystaltides://join?server=crystaltidessmp.net".to_string()];
        assert!(parse_deep_link_arg(&apex).is_some());
    }

    #[test]
    fn test_parse_deep_link_arg_rejects_malicious_jvm_injection() {
        // Intento de inyectar flag de JVM vía server
        let malicious_server_flag = vec![
            "crystaltides://join?server=-Dorg.lwjgl.librarypath=/evil&profile=default".to_string(),
        ];
        assert!(parse_deep_link_arg(&malicious_server_flag).is_none());

        // Intento de inyección de comando / espacios
        let malicious_spaces =
            vec!["crystaltides://join?server=mc.net%20--jvm-arg%3Dbad&profile=default".to_string()];
        assert!(parse_deep_link_arg(&malicious_spaces).is_none());

        // Intento de caracteres de control o puntos dobles
        let malicious_traversal_host =
            vec!["crystaltides://join?server=mc..evil.net&profile=default".to_string()];
        assert!(parse_deep_link_arg(&malicious_traversal_host).is_none());
    }

    #[test]
    fn test_parse_deep_link_arg_rejects_malicious_profile_traversal() {
        // Path traversal en profile
        let malicious_profile =
            vec!["crystaltides://join?server=mc.crystaltidessmp.net&profile=../evil".to_string()];
        assert!(parse_deep_link_arg(&malicious_profile).is_none());

        let malicious_profile_slash =
            vec!["crystaltides://join?server=mc.crystaltidessmp.net&profile=dir/name".to_string()];
        assert!(parse_deep_link_arg(&malicious_profile_slash).is_none());
    }

    #[test]
    fn test_parse_deep_link_arg_none_when_no_deep_link() {
        let normal_args = vec!["launcher.exe".to_string(), "--install".to_string()];
        assert!(parse_deep_link_arg(&normal_args).is_none());
    }
}
