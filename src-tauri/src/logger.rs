use std::collections::VecDeque;
use std::fs::{self, File, OpenOptions};
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::SystemTime;

static LOGGER: OnceLock<Arc<Mutex<LoggerState>>> = OnceLock::new();

struct LoggerState {
    #[allow(dead_code)]
    log_dir: PathBuf,
    launcher_file: Option<File>,
    minecraft_file: Option<File>,
}

fn is_leap_year(year: i32) -> bool {
    (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0)
}

fn compute_year_and_remaining_days(mut days: i64) -> (i32, i64) {
    let mut year = 1970;
    loop {
        let days_in_year = if is_leap_year(year) { 366 } else { 365 };
        if days >= days_in_year {
            days -= days_in_year;
            year += 1;
        } else {
            break;
        }
    }
    (year, days)
}

fn compute_month_and_day(year: i32, mut days: i64) -> (i32, i64) {
    let leap = if is_leap_year(year) { 1 } else { 0 };
    let month_days = [31, 28 + leap, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let mut month = 1;
    for &m_days in &month_days {
        if days >= m_days {
            days -= m_days;
            month += 1;
        } else {
            break;
        }
    }
    (month, days + 1)
}

pub fn format_timestamp() -> String {
    let now = SystemTime::now();
    let duration = now
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap_or_default();
    let total_secs = duration.as_secs();
    let millis = duration.subsec_millis();

    let secs = total_secs % 60;
    let mins = (total_secs / 60) % 60;
    let hours = (total_secs / 3600) % 24;

    let days = (total_secs / 86400) as i64;
    let (year, rem_days) = compute_year_and_remaining_days(days);
    let (month, day) = compute_month_and_day(year, rem_days);

    format!(
        "{:04}-{:02}-{:02} {:02}:{:02}:{:02}.{:03}",
        year, month, day, hours, mins, secs, millis
    )
}

pub fn get_logs_directory() -> PathBuf {
    if let Some(install_dir) = crate::sys::get_default_install_dir() {
        install_dir.join("logs")
    } else {
        PathBuf::from(".crystaltides_logs")
    }
}

fn sanitize_log_field(input: &str) -> String {
    input
        .chars()
        .map(|c| match c {
            '\r' | '\n' => ' ',
            c if c.is_control() && c != '\t' => ' ',
            _ => c,
        })
        .collect()
}

fn get_logger_state() -> &'static Arc<Mutex<LoggerState>> {
    LOGGER.get_or_init(|| {
        let dir = get_logs_directory();
        let _ = fs::create_dir_all(&dir);

        let launcher_log = dir.join("launcher.log");
        let launcher_prev = dir.join("launcher-previous.log");
        if launcher_log.exists() {
            let _ = fs::copy(&launcher_log, &launcher_prev);
        }

        let mc_log = dir.join("minecraft.log");
        let mc_prev = dir.join("minecraft-previous.log");
        if mc_log.exists() {
            let _ = fs::copy(&mc_log, &mc_prev);
        }

        let launcher_file = OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(true)
            .open(&launcher_log)
            .ok();

        let mc_file = OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(true)
            .open(&mc_log)
            .ok();

        let mut state = LoggerState {
            log_dir: dir,
            launcher_file,
            minecraft_file: mc_file,
        };

        let header = format!(
            "================================================================================\r\n\
             CrystalTides Launcher - Log Session Started\r\n\
             Date/Time: {}\r\n\
             Platform: {} ({})\r\n\
             Launcher Version: {}\r\n\
             ================================================================================\r\n",
            format_timestamp(),
            std::env::consts::OS,
            std::env::consts::ARCH,
            env!("CARGO_PKG_VERSION")
        );

        if let Some(ref mut f) = state.launcher_file {
            let _ = f.write_all(header.as_bytes());
            let _ = f.flush();
        }

        Arc::new(Mutex::new(state))
    })
}

pub fn init() {
    let _ = get_logger_state();
}

pub fn log(level: &str, module: &str, message: &str) {
    let timestamp = format_timestamp();
    let formatted = format!(
        "[{}] [{}] [{}] {}\n",
        timestamp,
        sanitize_log_field(level),
        sanitize_log_field(module),
        sanitize_log_field(message)
    );

    let state_arc = get_logger_state();
    let mut state = state_arc.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(ref mut file) = state.launcher_file {
        let _ = file.write_all(formatted.as_bytes());
        let _ = file.flush();
    }
}

pub fn log_minecraft(line: &str, level: &str) {
    let timestamp = format_timestamp();
    let clean_level = sanitize_log_field(level);
    let clean_line = sanitize_log_field(line);
    let formatted_mc = format!("[{}] [{}] {}\n", timestamp, clean_level, clean_line);

    let state_arc = get_logger_state();
    let mut state = state_arc.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(ref mut file) = state.minecraft_file {
        let _ = file.write_all(formatted_mc.as_bytes());
        if clean_level == "ERROR" {
            let _ = file.flush();
        }
    }
    // Only write critical errors or warnings from Minecraft to the main launcher log to avoid log bloat
    if clean_level == "ERROR" || clean_level == "WARN" {
        let formatted_launcher = format!(
            "[{}] [{}] [Minecraft] {}\n",
            timestamp, clean_level, clean_line
        );
        if let Some(ref mut file) = state.launcher_file {
            let _ = file.write_all(formatted_launcher.as_bytes());
            let _ = file.flush();
        }
    }
}

const MAX_LOG_LINES: usize = 5000;
const MAX_LOG_LINE_BYTES: usize = 16 * 1024;

pub fn read_recent_lines(file_path: &Path, max_lines: usize) -> Result<String, String> {
    if max_lines == 0 {
        return Ok(String::new());
    }
    let max_lines = max_lines.min(MAX_LOG_LINES);

    if !file_path.exists() {
        return Ok("No hay registros disponibles aún.".to_string());
    }

    let file = File::open(file_path).map_err(|e| format!("Error abriendo log: {}", e))?;
    let mut reader = BufReader::new(file);
    let mut ring_buffer = VecDeque::with_capacity(max_lines.min(1024));
    let mut buf = Vec::new();

    loop {
        buf.clear();
        let bytes_read = reader
            .read_until(b'\n', &mut buf)
            .map_err(|e| format!("Error leyendo log: {}", e))?;
        if bytes_read == 0 {
            break;
        }
        if buf.len() > MAX_LOG_LINE_BYTES {
            buf.truncate(MAX_LOG_LINE_BYTES);
        }
        let line = String::from_utf8_lossy(&buf)
            .trim_end_matches(&['\r', '\n'][..])
            .to_string();
        if ring_buffer.len() >= max_lines {
            ring_buffer.pop_front();
        }
        ring_buffer.push_back(line);
    }

    let lines_vec: Vec<String> = ring_buffer.into();
    Ok(lines_vec.join("\n"))
}

pub fn get_launcher_logs(max_lines: Option<usize>) -> Result<String, String> {
    let dir = get_logs_directory();
    let path = dir.join("launcher.log");
    read_recent_lines(&path, max_lines.unwrap_or(250))
}

pub fn get_minecraft_logs(max_lines: Option<usize>) -> Result<String, String> {
    let dir = get_logs_directory();
    let path = dir.join("minecraft.log");
    read_recent_lines(&path, max_lines.unwrap_or(250))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_read_recent_lines_clamps_max_and_handles_invalid_utf8() {
        let dir = tempfile::tempdir().unwrap();
        let log_path = dir.path().join("test.log");
        fs::write(&log_path, b"linea 1\nlinea \xff\xfe invalida\nlinea 3\n").unwrap();

        let out = read_recent_lines(&log_path, usize::MAX).unwrap();
        assert!(out.contains("linea 1"));
        assert!(out.contains("linea 3"));
    }
}
