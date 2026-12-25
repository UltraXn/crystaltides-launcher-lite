use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum CrashType {
    OutOfMemory,
    MixinConflict,
    GraphicsDriver,
    CorruptedConfig,
    JavaMismatch,
    MissingDependency,
    GenericCrash,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum SuggestedAction {
    IncreaseRam,
    DisableMod,
    UpdateGpuDriver,
    ResetOptions,
    UpdateJava,
    ViewLogs,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct CrashDiagnosis {
    pub crash_type: CrashType,
    pub title: String,
    pub explanation: String,
    pub offending_mod: Option<String>,
    pub recommendation: String,
    pub suggested_action: Option<SuggestedAction>,
    pub log_snippet: Option<String>,
}

fn check_oom_exit_code(code: i32) -> Option<CrashDiagnosis> {
    if code == 137 {
        Some(CrashDiagnosis {
            crash_type: CrashType::OutOfMemory,
            title: "Agotamiento de Memoria RAM (OutOfMemory)".to_string(),
            explanation: format!(
                "El proceso de la JVM fue abortado por el sistema operativo debido a falta de memoria RAM asignada (Código: {}).",
                code
            ),
            offending_mod: None,
            recommendation: "Aumenta la asignación de memoria RAM en Ajustes > Memoria del Launcher.".to_string(),
            suggested_action: Some(SuggestedAction::IncreaseRam),
            log_snippet: Some(format!("Process terminated with OOM exit code: {}", code)),
        })
    } else if code == -1073740791 {
        Some(CrashDiagnosis {
            crash_type: CrashType::GraphicsDriver,
            title: "Desbordamiento de Búfer / Fallo Crítico de Driver Gráfico".to_string(),
            explanation: "El proceso colapsó por una violación de integridad o desbordamiento nativo en la pila del controlador de GPU (STATUS_STACK_BUFFER_OVERRUN - 0xC0000409).".to_string(),
            offending_mod: None,
            recommendation: "Actualiza los controladores de tu GPU (NVIDIA / AMD / Intel) a su versión más reciente o reinstálalos limpiamente.".to_string(),
            suggested_action: Some(SuggestedAction::UpdateGpuDriver),
            log_snippet: Some("Process terminated with NTSTATUS 0xC0000409 (STATUS_STACK_BUFFER_OVERRUN)".to_string()),
        })
    } else {
        None
    }
}

const MAX_CRASH_LOG_BYTES: u64 = 4 * 1024 * 1024;
const MAX_JAR_MANIFEST_BYTES: u64 = 1024 * 1024;

fn read_bounded_utf8_lossy(path: &Path, max_bytes: u64) -> Option<String> {
    use std::io::Read;
    let meta = fs::symlink_metadata(path).ok()?;
    if meta.file_type().is_symlink() || !meta.file_type().is_file() {
        return None;
    }
    let file = fs::File::open(path).ok()?;
    let mut buf = Vec::new();
    file.take(max_bytes).read_to_end(&mut buf).ok()?;
    Some(String::from_utf8_lossy(&buf).into_owned())
}

fn read_tail_lines_bounded(path: &Path, max_lines: usize, max_bytes: u64) -> Option<String> {
    use std::io::{Read, Seek, SeekFrom};
    let meta = fs::symlink_metadata(path).ok()?;
    if meta.file_type().is_symlink() || !meta.file_type().is_file() {
        return None;
    }
    let mut file = fs::File::open(path).ok()?;
    let len = meta.len();
    if len > max_bytes {
        let _ = file.seek(SeekFrom::Start(len - max_bytes));
    }
    let mut buf = Vec::new();
    file.take(max_bytes).read_to_end(&mut buf).ok()?;
    let content = String::from_utf8_lossy(&buf);
    let lines: Vec<&str> = content.lines().collect();
    let start = lines.len().saturating_sub(max_lines);
    Some(lines[start..].join("\n"))
}

fn is_fresh_log(path: &Path, max_age_secs: u64) -> bool {
    let Ok(meta) = fs::symlink_metadata(path) else {
        return false;
    };
    if meta.file_type().is_symlink() || !meta.file_type().is_file() {
        return false;
    }
    if let Ok(modified) = meta.modified() {
        if let Ok(elapsed) = std::time::SystemTime::now().duration_since(modified) {
            return elapsed.as_secs() <= max_age_secs;
        }
    }
    true
}

fn read_newest_crash_report(base: &Path) -> Option<String> {
    let crash_reports_dir = base.join("crash-reports");
    if !crash_reports_dir.exists() || !crash_reports_dir.is_dir() {
        return None;
    }
    let entries = fs::read_dir(&crash_reports_dir).ok()?;
    let mut files: Vec<PathBuf> = entries
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|ext| ext == "txt"))
        .collect();
    files.sort_by_key(|p| fs::metadata(p).and_then(|m| m.modified()).ok());
    let newest = files.last()?;

    // Verificar que el reporte sea reciente (< 120 segundos) para no ignorar el latest.log actual
    if !is_fresh_log(newest, 120) {
        return None;
    }

    read_bounded_utf8_lossy(newest, MAX_CRASH_LOG_BYTES)
}

fn read_latest_log_for_mod_loading_failure(base: &Path) -> Option<String> {
    let latest_log = base.join("logs").join("latest.log");
    if !is_fresh_log(&latest_log, 300) {
        return None;
    }
    let content = read_bounded_utf8_lossy(&latest_log, MAX_CRASH_LOG_BYTES)?;
    if content.contains("ModLoadingException")
        || content.contains("dispatch for modid ")
        || content.contains("encountered an error while dispatching")
        || content.contains("has failed to load correctly")
        || content.contains("Failed to wait for future Registry initialization")
    {
        return Some(content);
    }
    None
}

fn is_masked_secondary_crash(text: &str) -> bool {
    text.contains("Cannot get config value before config is loaded")
        || text.contains("notenoughcrashes.mixinhandlers.InGameCatcher")
}

fn read_fallback_log_text(base: &Path) -> String {
    let candidates = [
        base.join("logs").join("ichor-boot.log"),
        base.join("logs").join("latest.log"),
    ];

    for target_log in &candidates {
        if is_fresh_log(target_log, 300) {
            if let Some(tail) = read_tail_lines_bounded(target_log, 300, MAX_CRASH_LOG_BYTES) {
                return tail;
            }
        }
    }
    String::new()
}

fn match_diagnosis_patterns(text: &str, exit_code: Option<i32>) -> CrashDiagnosis {
    if text.contains("java.lang.OutOfMemoryError")
        || text.contains("Could not reserve enough space")
        || text.contains("unable to create native thread")
    {
        return CrashDiagnosis {
            crash_type: CrashType::OutOfMemory,
            title: "Falta de Memoria RAM (OutOfMemoryError)".to_string(),
            explanation: "La máquina virtual Java excedió el límite de memoria asignada al cargar texturas o chunks.".to_string(),
            offending_mod: None,
            recommendation: "Aumenta la RAM a un mínimo de 4096 MB en Ajustes del Launcher.".to_string(),
            suggested_action: Some(SuggestedAction::IncreaseRam),
            log_snippet: extract_snippet(text, "OutOfMemoryError"),
        };
    }

    if text.contains("ZipException: zip file is empty")
        || text.contains("zip file is empty")
        || (text.contains("ZipException") && text.contains("error reading"))
    {
        return CrashDiagnosis {
            crash_type: CrashType::CorruptedConfig,
            title: "Archivo JAR Corrupto o Vacío (ZipException)".to_string(),
            explanation: "Un archivo JAR en la versión o librerías de la instancia está vacío (0 bytes) o corrupto, provocando un error en el cargador de Minecraft.".to_string(),
            offending_mod: None,
            recommendation: "El Launcher ha detectado y eliminado automáticamente el archivo corrupto. Vuelve a iniciar para regenerarlo.".to_string(),
            suggested_action: Some(SuggestedAction::ViewLogs),
            log_snippet: extract_snippet(text, "ZipException"),
        };
    }

    if text.contains("Failed to read the newly written transform cache")
        || (text.contains("TransformCacheManager") && text.contains("Not in GZIP format"))
        || (text.contains("quilt_loader") && text.contains("ZipException: Not in GZIP format"))
    {
        return CrashDiagnosis {
            crash_type: CrashType::CorruptedConfig,
            title: "Caché de Quilt Loader Corrupta (Auto-reparada)".to_string(),
            explanation: "La caché de transformaciones de Quilt (.cache/quilt_loader) estaba incompleta o dañada, impidiendo iniciar el juego.".to_string(),
            offending_mod: None,
            recommendation: "Crash Doctor ha purgado la caché corrupta automáticamente. Haz clic en 'Reintentar' para iniciar el juego limpiamente.".to_string(),
            suggested_action: Some(SuggestedAction::ViewLogs),
            log_snippet: extract_snippet(text, "Failed to read the newly written transform cache")
                .or_else(|| extract_snippet(text, "Not in GZIP format")),
        };
    }

    if text.contains("requires any version of") || text.contains("Could not find required mod") {
        return CrashDiagnosis {
            crash_type: CrashType::MissingDependency,
            title: "Falta de Dependencia Requerida".to_string(),
            explanation: "Uno de tus mods instalados requiere una librería complementaria (ej. Fabric API o Architectury) para funcionar.".to_string(),
            offending_mod: find_offending_mod_in_log(text),
            recommendation: "Instala la dependencia indicada o desactiva el mod en conflicto.".to_string(),
            suggested_action: Some(SuggestedAction::ViewLogs),
            log_snippet: extract_snippet(text, "requires")
                .or_else(|| extract_snippet(text, "Could not find required mod")),
        };
    }

    if text.contains("ModLoadingException")
        || text.contains("dispatch for modid ")
        || text.contains("encountered an error while dispatching")
        || text.contains("has failed to load correctly")
    {
        if let Some(offending) = find_offending_mod_in_log(text) {
            return CrashDiagnosis {
                crash_type: CrashType::MixinConflict,
                title: format!("Error al Cargar el Mod: {}", offending),
                explanation: format!(
                    "El mod '{}' falló durante la inicialización de Minecraft/NeoForge e impidió cargar el resto de los mods.",
                    offending
                ),
                offending_mod: Some(offending.clone()),
                recommendation: format!(
                    "Actualiza '{}' a una versión compatible con tu cargador actual o desactívalo temporalmente.",
                    offending
                ),
                suggested_action: Some(SuggestedAction::DisableMod),
                log_snippet: extract_snippet(text, "ModLoadingException")
                    .or_else(|| extract_snippet(text, "dispatch for modid "))
                    .or_else(|| extract_snippet(text, &offending)),
            };
        }
    }

    if let Some(offending) = find_offending_mod_in_log(text) {
        return CrashDiagnosis {
            crash_type: CrashType::MixinConflict,
            title: format!("Conflicto de Bytecode en Mod: {}", offending),
            explanation: format!("El mod '{}' colisionó al inyectar Mixins sobre el motor de Minecraft.", offending),
            offending_mod: Some(offending.clone()),
            recommendation: format!("Desactiva '{}' haciendo clic en 'Desactivar Mod' o actualízalo a su versión más reciente.", offending),
            suggested_action: Some(SuggestedAction::DisableMod),
            log_snippet: extract_snippet(text, &offending),
        };
    }

    if text.contains("UnsupportedClassVersionError")
        || text.contains("has been compiled by a more recent version of the Java Runtime")
    {
        return CrashDiagnosis {
            crash_type: CrashType::JavaMismatch,
            title: "Incompatibilidad de Versión de Java".to_string(),
            explanation: "Uno de los componentes o mods de Minecraft fue compilado con una versión de Java más moderna que la instalada en tu equipo (ej. requiere Java 21).".to_string(),
            offending_mod: None,
            recommendation: "Instala o selecciona Java 21 OpenJDK en los Ajustes del Launcher.".to_string(),
            suggested_action: Some(SuggestedAction::UpdateJava),
            log_snippet: extract_snippet(text, "UnsupportedClassVersionError")
                .or_else(|| extract_snippet(text, "compiled by a more recent version")),
        };
    }

    if text.contains("nvoglv64.dll")
        || text.contains("atio6axx.dll")
        || text.contains("ig9icd64.dll")
        || text.contains("EXCEPTION_ACCESS_VIOLATION")
    {
        return CrashDiagnosis {
            crash_type: CrashType::GraphicsDriver,
            title: "Fallo Crítico de Driver Gráfico (OpenGL)".to_string(),
            explanation: "El controlador de tu tarjeta gráfica sufrió una violación de acceso al interactuar con el pipeline OpenGL.".to_string(),
            offending_mod: None,
            recommendation: "Actualiza los controladores de tu GPU (NVIDIA / AMD / Intel) desde su panel oficial.".to_string(),
            suggested_action: Some(SuggestedAction::UpdateGpuDriver),
            log_snippet: extract_snippet(text, "EXCEPTION_ACCESS_VIOLATION"),
        };
    }

    if text.contains("options.txt") || text.contains("shaders.properties") {
        return CrashDiagnosis {
            crash_type: CrashType::CorruptedConfig,
            title: "Configuración de Opciones Corrupta".to_string(),
            explanation: "El archivo options.txt contiene parámetros gráficos que el motor actual no puede parsear.".to_string(),
            offending_mod: None,
            recommendation: "Restablece options.txt a sus valores por defecto con 1 clic.".to_string(),
            suggested_action: Some(SuggestedAction::ResetOptions),
            log_snippet: extract_snippet(text, "options.txt"),
        };
    }

    CrashDiagnosis {
        crash_type: CrashType::GenericCrash,
        title: "Crash Inesperado de Minecraft".to_string(),
        explanation: format!("El juego colapsó con código de salida {:?}.", exit_code),
        offending_mod: None,
        recommendation: "Revisa los registros detallados en la pestaña de Logs.".to_string(),
        suggested_action: None,
        log_snippet: Some(text.lines().take(20).collect::<Vec<&str>>().join("\n")),
    }
}

/// Token conocido cuyo valor (lo que va tras el prefijo) se redacta.
struct SecretRule {
    prefix: &'static str,
    ignore_case: bool,
    replacement: &'static str,
    /// Caracteres que se saltan entre el prefijo y el valor.
    separators: &'static [char],
    /// Caracteres que cierran el valor, además del espacio en blanco.
    terminators: &'static [char],
}

const SECRET_RULES: &[SecretRule] = &[
    SecretRule {
        prefix: "--accessToken",
        ignore_case: true,
        replacement: "--accessToken [REDACTED]",
        separators: &['=', ' ', '\t'],
        terminators: &['"', '\''],
    },
    SecretRule {
        prefix: "--uuid",
        ignore_case: true,
        replacement: "--uuid [REDACTED]",
        separators: &['=', ' ', '\t'],
        terminators: &['"', '\''],
    },
    SecretRule {
        prefix: "Session ID is ",
        ignore_case: false,
        replacement: "Session ID is [REDACTED]",
        separators: &[' ', '\t'],
        terminators: &[',', '"', '\''],
    },
    SecretRule {
        prefix: "Bearer ",
        ignore_case: false,
        replacement: "Bearer [REDACTED]",
        separators: &[' ', '\t'],
        terminators: &['"', '\'', ','],
    },
];

const REDACTED_USER: &str = "[USER]";

fn starts_with_at(chars: &[char], i: usize, prefix: &str, ignore_case: bool) -> bool {
    prefix.chars().enumerate().all(|(offset, p)| {
        chars
            .get(i + offset)
            .is_some_and(|c| *c == p || (ignore_case && c.eq_ignore_ascii_case(&p)))
    })
}

fn skip_while(chars: &[char], mut i: usize, pred: impl Fn(char) -> bool) -> usize {
    while i < chars.len() && pred(chars[i]) {
        i += 1;
    }
    i
}

fn is_path_separator(c: char) -> bool {
    c == '\\' || c == '/'
}

/// Redacta el valor de un token conocido; devuelve el índice tras el valor.
/// Soporta valores entrecomillados (`--accessToken "secret"` o `Bearer 'tok'`).
fn redact_secret(chars: &[char], i: usize, out: &mut String) -> Option<usize> {
    let rule = SECRET_RULES
        .iter()
        .find(|r| starts_with_at(chars, i, r.prefix, r.ignore_case))?;
    out.push_str(rule.replacement);
    let value_start = skip_while(chars, i + rule.prefix.len(), |c| {
        rule.separators.contains(&c)
    });
    if let Some(&quote @ ('"' | '\'')) = chars.get(value_start) {
        let after_open = value_start + 1;
        let end = skip_while(chars, after_open, |c| c != quote && c != '\r' && c != '\n');
        return Some(if chars.get(end) == Some(&quote) {
            end + 1
        } else {
            end
        });
    }
    Some(skip_while(chars, value_start, |c| {
        !c.is_whitespace() && !rule.terminators.contains(&c)
    }))
}

/// Prefijo de perfil de Windows (`C:\Users\` o `C:/Users/`) en `i`, ya normalizado.
fn windows_profile_prefix(chars: &[char], i: usize) -> Option<String> {
    let drive = *chars.get(i)?;
    let sep = *chars.get(i + 2)?;
    let matches = drive.is_ascii_alphabetic()
        && chars.get(i + 1) == Some(&':')
        && is_path_separator(sep)
        && starts_with_at(chars, i + 3, "users", true)
        && chars.get(i + 8).is_some_and(|c| is_path_separator(*c));
    matches.then(|| format!("{drive}:{sep}Users{sep}"))
}

/// Redacta el nombre de usuario de una ruta de perfil (Windows, Linux o macOS);
/// devuelve el índice tras el nombre y su separador.
fn redact_user_path(chars: &[char], i: usize, out: &mut String) -> Option<usize> {
    let (prefix, user_start, terminators): (String, usize, &[char]) =
        if let Some(prefix) = windows_profile_prefix(chars, i) {
            (prefix, i + 9, &['\\', '/', '"', '\''])
        } else if starts_with_at(chars, i, "/home/", false) {
            ("/home/".to_string(), i + 6, &['/', '"', '\''])
        } else if starts_with_at(chars, i, "/Users/", false) {
            ("/Users/".to_string(), i + 7, &['/', '"', '\''])
        } else {
            return None;
        };

    let user_end = skip_while(chars, user_start, |c| {
        !c.is_whitespace() && !terminators.contains(&c)
    });
    if chars[user_start..user_end]
        .iter()
        .copied()
        .eq(REDACTED_USER.chars())
    {
        return None;
    }

    out.push_str(&prefix);
    out.push_str(REDACTED_USER);
    match chars.get(user_end) {
        Some(&sep) if is_path_separator(sep) => {
            out.push(sep);
            Some(user_end + 1)
        }
        _ => Some(user_end),
    }
}

pub fn sanitize_crash_log(raw: &str) -> String {
    let chars: Vec<char> = raw.chars().collect();
    let mut out = String::with_capacity(raw.len());
    let mut i = 0;

    while i < chars.len() {
        let redacted =
            redact_secret(&chars, i, &mut out).or_else(|| redact_user_path(&chars, i, &mut out));
        match redacted {
            Some(next) => i = next,
            None => {
                out.push(chars[i]);
                i += 1;
            }
        }
    }

    out
}

fn is_quilt_cache_corruption(text: &str) -> bool {
    text.contains("Failed to read the newly written transform cache")
        || (text.contains("TransformCacheManager") && text.contains("Not in GZIP format"))
        || (text.contains("quilt_loader") && text.contains("ZipException: Not in GZIP format"))
}

fn sanitize_diagnosis(diag: &mut CrashDiagnosis) {
    diag.title = sanitize_crash_log(&diag.title);
    diag.explanation = sanitize_crash_log(&diag.explanation);
    if let Some(mod_name) = diag.offending_mod.as_mut() {
        *mod_name = sanitize_crash_log(mod_name);
    }
    if let Some(snippet) = diag.log_snippet.as_mut() {
        *snippet = sanitize_crash_log(snippet);
    }
}

fn try_purge_quilt_cache_safely(base: &Path) -> bool {
    let cache_dir = base.join(".cache");
    let quilt_cache = cache_dir.join("quilt_loader");
    let Ok(cache_meta) = fs::symlink_metadata(&cache_dir) else {
        return false;
    };
    if cache_meta.file_type().is_symlink() || !cache_meta.file_type().is_dir() {
        return false;
    }
    let Ok(quilt_meta) = fs::symlink_metadata(&quilt_cache) else {
        return false;
    };
    if quilt_meta.file_type().is_symlink() || !quilt_meta.file_type().is_dir() {
        return false;
    }
    match fs::remove_dir_all(&quilt_cache) {
        Ok(()) => true,
        Err(e) => {
            crate::logger::log(
                "WARN",
                "CrashDoctor",
                &format!("No se pudo purgar caché de Quilt {:?}: {}", quilt_cache, e),
            );
            false
        }
    }
}

pub fn analyze_latest_crash_sync(
    game_dir: &str,
    exit_code: Option<i32>,
) -> Result<CrashDiagnosis, String> {
    // Devuelve al frontend el contenido de los logs que encuentre: solo en carpetas autorizadas
    let base = crate::agent::validate_game_dir(game_dir)?;
    let base = base.as_path();
    let crash_report_text = read_newest_crash_report(base).unwrap_or_default();
    let mut latest_crash_text =
        if !crash_report_text.is_empty() && is_masked_secondary_crash(&crash_report_text) {
            read_latest_log_for_mod_loading_failure(base).unwrap_or(crash_report_text)
        } else if crash_report_text.is_empty() {
            read_fallback_log_text(base)
        } else {
            crash_report_text
        };

    if latest_crash_text.is_empty() {
        if let Some(code) = exit_code {
            if let Some(mut diag) = check_oom_exit_code(code) {
                sanitize_diagnosis(&mut diag);
                return Ok(diag);
            }
        }

        return Ok(CrashDiagnosis {
            crash_type: CrashType::GenericCrash,
            title: "Cierre Inesperado de Minecraft".to_string(),
            explanation: format!(
                "El proceso terminó con código {}. No se encontraron reportes de crash detallados.",
                exit_code.unwrap_or(1)
            ),
            offending_mod: None,
            recommendation:
                "Verifica que tus controladores gráficos y la versión de Java sean compatibles."
                    .to_string(),
            suggested_action: None,
            log_snippet: None,
        });
    }

    let mut diag = match_diagnosis_patterns(&latest_crash_text, exit_code);
    if diag.crash_type == CrashType::GenericCrash {
        if let Some(modload_log) = read_latest_log_for_mod_loading_failure(base) {
            let root_diag = match_diagnosis_patterns(&modload_log, exit_code);
            if root_diag.crash_type != CrashType::GenericCrash {
                diag = root_diag;
                latest_crash_text = modload_log;
            }
        }
    }
    if is_quilt_cache_corruption(&latest_crash_text) {
        let _ = try_purge_quilt_cache_safely(base);
    }
    if diag.crash_type == CrashType::GenericCrash {
        if let Some(code) = exit_code {
            if let Some(mut oom_diag) = check_oom_exit_code(code) {
                sanitize_diagnosis(&mut oom_diag);
                return Ok(oom_diag);
            }
        }
    }

    sanitize_diagnosis(&mut diag);

    Ok(diag)
}

#[tauri::command]
pub async fn analyze_latest_crash(
    game_dir: String,
    exit_code: Option<i32>,
) -> Result<CrashDiagnosis, String> {
    tokio::task::spawn_blocking(move || analyze_latest_crash_sync(&game_dir, exit_code))
        .await
        .map_err(|e| e.to_string())?
}

/// Desactiva automáticamente un mod conflictivo renombrándolo a `.disabled` (versión síncrona interna)
pub fn fix_offending_mod_sync(game_dir: &str, mod_name: &str) -> Result<String, String> {
    let base = crate::agent::validate_game_dir(game_dir)?;
    let clean_search = mod_name.to_lowercase().replace('_', "-");
    if clean_search.trim().is_empty() {
        return Err("Nombre de mod vacío.".to_string());
    }

    let mods_dir = base.join("mods");
    if !mods_dir.exists() {
        return Err("El directorio de mods no existe.".to_string());
    }

    let entries =
        fs::read_dir(&mods_dir).map_err(|e| format!("Error leyendo directorio mods: {}", e))?;

    let jar_files: Vec<(PathBuf, String)> = entries
        .flatten()
        .filter_map(|e| {
            let ft = e.file_type().ok()?;
            if ft.is_symlink() || !ft.is_file() {
                return None;
            }
            let p = e.path();
            let name = p.file_name()?.to_str()?.to_string();
            if name.ends_with(".jar") {
                Some((p, name))
            } else {
                None
            }
        })
        .collect();

    let target = jar_files
        .iter()
        .find(|(p, file_name)| matches_mod_id_or_name(p, file_name, &clean_search, "jar"));

    if let Some((p, file_name)) = target {
        let disabled_path = mods_dir.join(format!("{}.disabled", file_name));
        if disabled_path.exists() {
            return Err(format!(
                "Ya existe '{}.disabled'; resuelve el duplicado manualmente.",
                file_name
            ));
        }
        fs::rename(p, &disabled_path)
            .map_err(|e| format!("Error renombrando mod a .disabled: {}", e))?;

        crate::logger::log(
            "INFO",
            "CrashDoctor",
            &format!("Mod conflictivo desactivado exitosamente: {}", file_name),
        );

        return Ok(format!("Mod '{}' desactivado correctamente.", file_name));
    }

    Err(format!(
        "No se encontró ningún archivo .jar correspondiente a '{}' en la carpeta mods.",
        mod_name
    ))
}

#[tauri::command]
pub async fn fix_offending_mod(game_dir: String, mod_name: String) -> Result<String, String> {
    tokio::task::spawn_blocking(move || fix_offending_mod_sync(&game_dir, &mod_name))
        .await
        .map_err(|e| e.to_string())?
}

/// Re-habilita un mod previamente desactivado quitando la extensión `.disabled` (versión síncrona interna)
pub fn enable_offending_mod_sync(game_dir: &str, mod_name: &str) -> Result<String, String> {
    let base = crate::agent::validate_game_dir(game_dir)?;
    let clean_search = mod_name.to_lowercase().replace('_', "-");
    if clean_search.trim().is_empty() {
        return Err("Nombre de mod vacío.".to_string());
    }

    let mods_dir = base.join("mods");
    if !mods_dir.exists() {
        return Err("El directorio de mods no existe.".to_string());
    }

    let entries =
        fs::read_dir(&mods_dir).map_err(|e| format!("Error leyendo directorio mods: {}", e))?;

    let disabled_files: Vec<(PathBuf, String)> = entries
        .flatten()
        .filter_map(|e| {
            let ft = e.file_type().ok()?;
            if ft.is_symlink() || !ft.is_file() {
                return None;
            }
            let p = e.path();
            let name = p.file_name()?.to_str()?.to_string();
            if name.ends_with(".jar.disabled") {
                Some((p, name))
            } else {
                None
            }
        })
        .collect();

    let target = disabled_files
        .iter()
        .find(|(p, file_name)| matches_mod_id_or_name(p, file_name, &clean_search, "jar.disabled"));

    if let Some((p, file_name)) = target {
        let enabled_name = file_name.strip_suffix(".disabled").unwrap_or(file_name);
        let enabled_path = mods_dir.join(enabled_name);
        if enabled_path.exists() {
            return Err(format!(
                "Ya existe '{}'; resuelve el duplicado manualmente.",
                enabled_name
            ));
        }
        fs::rename(p, &enabled_path).map_err(|e| format!("Error re-habilitando mod: {}", e))?;

        crate::logger::log(
            "INFO",
            "CrashDoctor",
            &format!("Mod re-habilitado exitosamente: {}", enabled_name),
        );

        return Ok(format!(
            "Mod '{}' re-habilitado correctamente.",
            enabled_name
        ));
    }

    Err(format!(
        "No se encontró ningún archivo .disabled correspondiente a '{}'.",
        mod_name
    ))
}

#[tauri::command]
pub async fn enable_offending_mod(game_dir: String, mod_name: String) -> Result<String, String> {
    tokio::task::spawn_blocking(move || enable_offending_mod_sync(&game_dir, &mod_name))
        .await
        .map_err(|e| e.to_string())?
}

fn read_zip_entry_bounded<R: std::io::Read>(
    entry: &mut zip::read::ZipFile<'_, R>,
    max_bytes: u64,
) -> Option<String> {
    use std::io::Read;
    let mut buf = Vec::new();
    entry.take(max_bytes + 1).read_to_end(&mut buf).ok()?;
    if buf.len() as u64 > max_bytes {
        return None;
    }
    String::from_utf8(buf).ok()
}

/// Extrae identificadores de mod declarados internamente en un archivo JAR leyendo
/// fabric.mod.json, quilt.mod.json, META-INF/mods.toml o mcmod.info.
fn get_mod_ids_from_jar(path: &Path) -> Vec<String> {
    let mut ids = Vec::new();
    let file = match fs::File::open(path) {
        Ok(f) => f,
        Err(_) => return ids,
    };
    let mut archive = match zip::ZipArchive::new(file) {
        Ok(a) => a,
        Err(_) => return ids,
    };

    // 1. Fabric mod: fabric.mod.json
    if let Ok(mut entry) = archive.by_name("fabric.mod.json") {
        if let Some(content) = read_zip_entry_bounded(&mut entry, MAX_JAR_MANIFEST_BYTES) {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&content) {
                if let Some(id) = val.get("id").and_then(|v| v.as_str()) {
                    ids.push(id.to_lowercase().replace('_', "-"));
                }
                if let Some(provides) = val.get("provides").and_then(|v| v.as_array()) {
                    for p in provides {
                        if let Some(pid) = p.as_str() {
                            ids.push(pid.to_lowercase().replace('_', "-"));
                        }
                    }
                }
            }
        }
    }

    // 2. Quilt mod: quilt.mod.json
    if let Ok(mut entry) = archive.by_name("quilt.mod.json") {
        if let Some(content) = read_zip_entry_bounded(&mut entry, MAX_JAR_MANIFEST_BYTES) {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&content) {
                if let Some(loader) = val.get("quilt_loader") {
                    if let Some(id) = loader.get("id").and_then(|v| v.as_str()) {
                        ids.push(id.to_lowercase().replace('_', "-"));
                    }
                    if let Some(provides) = loader.get("provides").and_then(|v| v.as_array()) {
                        for p in provides {
                            if let Some(pid) = p.as_str() {
                                ids.push(pid.to_lowercase().replace('_', "-"));
                            } else if let Some(pid) = p.get("id").and_then(|v| v.as_str()) {
                                ids.push(pid.to_lowercase().replace('_', "-"));
                            }
                        }
                    }
                }
            }
        }
    }

    // 3. Forge / NeoForge: META-INF/mods.toml o META-INF/neoforge.mods.toml
    // Solo lee `modId` dentro de bloques `[[mods]]` (nunca `[[dependencies.*]]`)
    for manifest_path in &["META-INF/mods.toml", "META-INF/neoforge.mods.toml"] {
        if let Ok(mut entry) = archive.by_name(manifest_path) {
            if let Some(content) = read_zip_entry_bounded(&mut entry, MAX_JAR_MANIFEST_BYTES) {
                let mut in_mods_section = false;
                for line in content.lines() {
                    let without_comment = line.split('#').next().unwrap_or("").trim();
                    if without_comment.is_empty() {
                        continue;
                    }
                    if without_comment.starts_with('[') {
                        in_mods_section = without_comment == "[[mods]]";
                        continue;
                    }
                    if !in_mods_section {
                        continue;
                    }
                    if let Some(rest) = without_comment.strip_prefix("modId") {
                        let rest = rest.trim_start();
                        if let Some(rest) = rest.strip_prefix('=') {
                            let clean_id = rest.trim().trim_matches(|c| c == '"' || c == '\'');
                            if !clean_id.is_empty() {
                                ids.push(clean_id.to_lowercase().replace('_', "-"));
                            }
                        }
                    }
                }
            }
        }
    }

    // 4. Legacy Forge: mcmod.info
    if let Ok(mut entry) = archive.by_name("mcmod.info") {
        if let Some(content) = read_zip_entry_bounded(&mut entry, MAX_JAR_MANIFEST_BYTES) {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&content) {
                if let Some(arr) = val.as_array() {
                    for item in arr {
                        if let Some(id) = item.get("modid").and_then(|v| v.as_str()) {
                            ids.push(id.to_lowercase().replace('_', "-"));
                        }
                    }
                }
            }
        }
    }

    ids
}

fn matches_mod_id_or_name(
    jar_path: &Path,
    file_name: &str,
    clean_search: &str,
    expected_ext: &str,
) -> bool {
    let internal_ids = get_mod_ids_from_jar(jar_path);
    if internal_ids.iter().any(|id| id == clean_search) {
        return true;
    }

    // Fallback estricto por nombre de archivo (solo prefijo o nombre exacto, nunca substring permisivo)
    let norm = file_name.to_lowercase().replace('_', "-");
    norm == format!("{}.{}", clean_search, expected_ext)
        || norm.starts_with(&format!("{}-", clean_search))
}

/// Restablece `options.txt` haciendo un backup automático a `options.txt.bak` (versión síncrona interna)
pub fn reset_options_txt_sync(game_dir: &str) -> Result<String, String> {
    let base = crate::agent::validate_game_dir(game_dir)?;
    let options_path = base.join("options.txt");
    if let Ok(meta) = fs::symlink_metadata(&options_path) {
        if meta.file_type().is_symlink() || !meta.file_type().is_file() {
            return Err("options.txt no es un archivo regular válido.".to_string());
        }
        let backup_path = base.join("options.txt.bak");
        fs::rename(&options_path, &backup_path)
            .map_err(|e| format!("Error respaldando options.txt: {}", e))?;
        crate::logger::log(
            "INFO",
            "CrashDoctor",
            "options.txt respaldado y reiniciado.",
        );
        Ok("Configuración options.txt restablecida con éxito.".to_string())
    } else {
        Ok(
            "options.txt no existía; se regenerará automáticamente al iniciar el juego."
                .to_string(),
        )
    }
}

/// Restablece `options.txt` haciendo un backup automático a `options.txt.bak`
#[tauri::command]
pub async fn reset_options_txt(game_dir: String) -> Result<String, String> {
    tokio::task::spawn_blocking(move || reset_options_txt_sync(&game_dir))
        .await
        .map_err(|e| e.to_string())?
}

fn extract_mod_id_from_line(line: &str) -> Option<String> {
    if let Some(pos) = line.find("Mixin apply for mod ") {
        let after = &line[pos + 20..];
        let mod_id = after.split_whitespace().next().unwrap_or("");
        if !mod_id.is_empty() {
            return Some(mod_id.to_string());
        }
    }
    if let Some(pos) = line.find("from mod '") {
        let after = &line[pos + 10..];
        if let Some(end_quote) = after.find('\'') {
            let mod_id = &after[..end_quote];
            if !mod_id.is_empty() {
                return Some(mod_id.to_string());
            }
        }
    }
    if let Some(pos) = line.find("Duplicate mods found: '") {
        let after = &line[pos + 23..];
        if let Some(end_quote) = after.find('\'') {
            let mod_id = &after[..end_quote];
            if !mod_id.is_empty() {
                return Some(mod_id.to_string());
            }
        }
    }
    if let Some(pos) = line.find("dispatch for modid ") {
        let after = &line[pos + 19..];
        let mod_id = after
            .split_whitespace()
            .next()
            .unwrap_or("")
            .trim_matches(|c: char| !c.is_ascii_alphanumeric() && c != '_' && c != '-');
        if !mod_id.is_empty() {
            return Some(mod_id.to_string());
        }
    }
    for marker in [
        ") encountered an error while dispatching",
        ") has failed to load correctly",
    ] {
        if let Some(end_paren) = line.find(marker) {
            if let Some(open_paren) = line[..end_paren].rfind('(') {
                let mod_id = line[open_paren + 1..end_paren].trim();
                if !mod_id.is_empty()
                    && mod_id
                        .chars()
                        .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
                {
                    return Some(mod_id.to_string());
                }
            }
        }
    }
    None
}

fn find_offending_mod_in_log(log: &str) -> Option<String> {
    for line in log.lines() {
        if let Some(mod_id) = extract_mod_id_from_line(line) {
            return Some(mod_id);
        }
    }
    None
}

fn extract_snippet(text: &str, target: &str) -> Option<String> {
    let lines: Vec<&str> = text.lines().collect();
    for (i, line) in lines.iter().enumerate() {
        if line.contains(target) {
            let start = i.saturating_sub(2);
            let end = (i + 10).min(lines.len());
            return Some(lines[start..end].join("\n"));
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_find_offending_mod_in_log() {
        let sample_mixin_log = "org.spongepowered.asm.mixin.transformer.throwables.MixinTransformerError: Mixin apply for mod sodium failed";
        assert_eq!(
            find_offending_mod_in_log(sample_mixin_log),
            Some("sodium".to_string())
        );

        let sample_dup_log = "Duplicate mods found: 'iris' is installed multiple times";
        assert_eq!(
            find_offending_mod_in_log(sample_dup_log),
            Some("iris".to_string())
        );
    }

    #[test]
    fn test_match_diagnosis_oom() {
        let diag = match_diagnosis_patterns("java.lang.OutOfMemoryError: Java heap space", Some(1));
        assert_eq!(diag.crash_type, CrashType::OutOfMemory);
        assert_eq!(diag.suggested_action, Some(SuggestedAction::IncreaseRam));
    }

    #[test]
    fn test_match_diagnosis_driver_crash() {
        let diag = match_diagnosis_patterns("EXCEPTION_ACCESS_VIOLATION in nvoglv64.dll", Some(1));
        assert_eq!(diag.crash_type, CrashType::GraphicsDriver);
        assert_eq!(
            diag.suggested_action,
            Some(SuggestedAction::UpdateGpuDriver)
        );
    }

    #[test]
    fn test_match_diagnosis_quilt_cache() {
        let text = "org.quiltmc.loader.impl.discovery.ModResolutionException: Failed to read the newly written transform cache!\nCaused by: java.util.zip.ZipException: Not in GZIP format";
        let diag = match_diagnosis_patterns(text, Some(1));
        assert_eq!(diag.crash_type, CrashType::CorruptedConfig);
        assert!(diag.title.contains("Quilt"));
    }

    #[test]
    fn test_get_mod_ids_from_jar_and_fix_offending_mod() {
        use std::io::Write;
        let temp_dir = tempfile::tempdir().expect("temp dir");
        let mods_dir = temp_dir.path().join("mods");
        fs::create_dir_all(&mods_dir).expect("create mods dir");

        let jar_path = mods_dir.join("arbitrary_renderer_v1.0.jar");
        let file = fs::File::create(&jar_path).expect("create jar file");
        let mut zip_writer = zip::ZipWriter::new(file);
        let options = zip::write::SimpleFileOptions::default();
        zip_writer
            .start_file("fabric.mod.json", options)
            .expect("start file");
        let fabric_json =
            r#"{"schemaVersion":1,"id":"sodium","name":"Sodium","provides":["sodium-extra"]}"#;
        zip_writer
            .write_all(fabric_json.as_bytes())
            .expect("write fabric.mod.json");
        zip_writer.finish().expect("finish zip");

        let extracted_ids = get_mod_ids_from_jar(&jar_path);
        assert!(extracted_ids.contains(&"sodium".to_string()));
        assert!(extracted_ids.contains(&"sodium-extra".to_string()));

        let game_dir = temp_dir.path().to_str().expect("valid path");
        let res = fix_offending_mod_sync(game_dir, "sodium");
        assert!(res.is_ok());

        let disabled_path = mods_dir.join("arbitrary_renderer_v1.0.jar.disabled");
        assert!(disabled_path.exists());
        assert!(!jar_path.exists());

        let res_enable = enable_offending_mod_sync(game_dir, "sodium");
        assert!(res_enable.is_ok());
        assert!(jar_path.exists());
        assert!(!disabled_path.exists());
    }

    #[test]
    fn test_sanitize_crash_log_redacts_tokens_and_user_paths() {
        let raw = r#"Exception in thread "main" java.lang.RuntimeException
    Arguments: --username Player1 --accessToken e4d98a00-1122-3344-5566-778899aabbcc --version 1.21.1
    Session ID is token-secret-xyz-789
    Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.doNotLeak
    Loaded config from C:\Users\john_doe\AppData\Roaming\.minecraft\options.txt
    Loading asset /home/penguin/.minecraft/assets/indexes/1.21.json
    Cache path /Users/steve/Library/Application Support/minecraft/cache
"#;

        let sanitized = sanitize_crash_log(raw);

        // Tokens
        assert!(!sanitized.contains("e4d98a00-1122-3344-5566-778899aabbcc"));
        assert!(sanitized.contains("--accessToken [REDACTED]"));

        assert!(!sanitized.contains("token-secret-xyz-789"));
        assert!(sanitized.contains("Session ID is [REDACTED]"));

        assert!(!sanitized.contains("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"));
        assert!(sanitized.contains("Bearer [REDACTED]"));

        // User paths
        assert!(!sanitized.contains("john_doe"));
        assert!(sanitized.contains(r"C:\Users\[USER]\AppData\Roaming\.minecraft\options.txt"));

        assert!(!sanitized.contains("penguin"));
        assert!(sanitized.contains("/home/[USER]/.minecraft/assets/indexes/1.21.json"));

        assert!(!sanitized.contains("steve"));
        assert!(sanitized.contains("/Users/[USER]/Library/Application Support/minecraft/cache"));
    }

    #[test]
    fn test_sanitize_crash_log_variantes_y_idempotencia() {
        let raw = "--ACCESSTOKEN=abc123 --uuid 0f1e2d D:/users/ana/x \"Bearer tok\" Session ID is s1,next";
        let sanitized = sanitize_crash_log(raw);
        assert_eq!(
            sanitized,
            "--accessToken [REDACTED] --uuid [REDACTED] D:/Users/[USER]/x \"Bearer [REDACTED]\" Session ID is [REDACTED],next"
        );
        // Volver a sanitizar no cambia nada (no se redacta "[USER]" ni "[REDACTED]" dos veces)
        assert_eq!(sanitize_crash_log(&sanitized), sanitized);
        // Sin coincidencias el texto queda intacto, incluidos caracteres no ASCII
        assert_eq!(sanitize_crash_log("Créditos: 5 → OK"), "Créditos: 5 → OK");
    }

    #[test]
    fn test_sanitize_crash_log_idempotent_on_already_redacted() {
        let input = "Path: C:\\Users\\[USER]\\AppData and /home/[USER]/.minecraft";
        let out = sanitize_crash_log(input);
        assert_eq!(out, input);
    }

    #[test]
    fn test_sanitize_crash_log_redacts_quoted_secrets() {
        let raw = "--accessToken \"super-secret-token\" Authorization: Bearer 'jwt.secret.val'";
        let sanitized = sanitize_crash_log(raw);
        assert!(!sanitized.contains("super-secret-token"));
        assert!(!sanitized.contains("jwt.secret.val"));
        assert!(sanitized.contains("--accessToken [REDACTED]"));
        assert!(sanitized.contains("Bearer [REDACTED]"));
    }

    #[test]
    fn test_get_mod_ids_from_toml_ignores_dependencies_section() {
        use std::io::Write;
        let temp_dir = tempfile::tempdir().expect("temp dir");
        let jar_path = temp_dir.path().join("mymod.jar");
        let file = fs::File::create(&jar_path).expect("create jar");
        let mut zip_writer = zip::ZipWriter::new(file);
        let options = zip::write::SimpleFileOptions::default();
        zip_writer
            .start_file("META-INF/neoforge.mods.toml", options)
            .expect("start file");
        let toml = r#"
modLoader="javafml"
[[mods]]
modId="my_awesome_mod" # inline comment
[[dependencies.my_awesome_mod]]
modId="neoforge"
[[dependencies.my_awesome_mod]]
modId="minecraft"
"#;
        zip_writer.write_all(toml.as_bytes()).expect("write toml");
        zip_writer.finish().expect("finish zip");

        let ids = get_mod_ids_from_jar(&jar_path);
        assert_eq!(ids, vec!["my-awesome-mod".to_string()]);
    }

    #[test]
    fn test_match_diagnosis_neoforge_mod_loading_exception() {
        let log = r#"[modloading-sync-worker/ERROR] [net.neoforged.fml.ModContainer/LOADING]: Caught exception during event net.neoforged.neoforge.registries.RegisterEvent dispatch for modid endrem
	Suppressed: net.neoforged.fml.ModLoadingException: Loading errors encountered:
	- End Remastered (endrem) encountered an error while dispatching the net.neoforged.neoforge.registries.RegisterEvent event
	  java.lang.IllegalStateException: Adding duplicate value 'RecordCodec[...]' to registry"#;
        let diag = match_diagnosis_patterns(log, Some(1));
        assert_eq!(diag.crash_type, CrashType::MixinConflict);
        assert_eq!(diag.offending_mod.as_deref(), Some("endrem"));
        assert_eq!(diag.suggested_action, Some(SuggestedAction::DisableMod));
        assert!(diag.title.contains("endrem"));
    }

    #[test]
    fn test_masked_secondary_crash_prefers_latest_log_mod_loading_root_cause() {
        let temp_dir = tempfile::tempdir().expect("temp dir");
        let crash_dir = temp_dir.path().join("crash-reports");
        let logs_dir = temp_dir.path().join("logs");
        fs::create_dir_all(&crash_dir).unwrap();
        fs::create_dir_all(&logs_dir).unwrap();

        fs::write(
            crash_dir.join("crash-2026-12-25_00.24.51-client.txt"),
            "java.lang.IllegalStateException: Cannot get config value before config is loaded.\n\tat fudge.notenoughcrashes.mixinhandlers.InGameCatcher.handleClientCrash(InGameCatcher.java:36)\n",
        )
        .unwrap();
        fs::write(
            logs_dir.join("latest.log"),
            "Suppressed: net.neoforged.fml.ModLoadingException: Loading errors encountered:\n- End Remastered (endrem) encountered an error while dispatching RegisterEvent\n",
        )
        .unwrap();

        let crash_text = read_newest_crash_report(temp_dir.path()).unwrap();
        assert!(is_masked_secondary_crash(&crash_text));
        let root_log = read_latest_log_for_mod_loading_failure(temp_dir.path()).unwrap();
        let diag = match_diagnosis_patterns(&root_log, Some(1));
        assert_eq!(diag.offending_mod.as_deref(), Some("endrem"));
    }
}
