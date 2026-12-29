use serde_json::json;
use std::io::{self, Read, Write};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

static PLAY_START_TIMESTAMP: AtomicU64 = AtomicU64::new(0);
static NONCE_COUNTER: AtomicU64 = AtomicU64::new(1);

const DEFAULT_DISCORD_APP_ID: &str = "1284568903214567890"; // Client ID de CrystalTides
const IPC_IO_TIMEOUT: Duration = Duration::from_secs(2);
const OPCODE_HANDSHAKE: u32 = 0;
const OPCODE_FRAME: u32 = 1;
const OPCODE_CLOSE: u32 = 2;
const OPCODE_PING: u32 = 3;
const OPCODE_PONG: u32 = 4;

fn next_nonce() -> String {
    let seq = NONCE_COUNTER.fetch_add(1, Ordering::Relaxed);
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    format!("{}-{}", ts, seq)
}

#[cfg(target_os = "windows")]
type IpcTransport = std::fs::File;

#[cfg(unix)]
type IpcTransport = std::os::unix::net::UnixStream;

pub struct DiscordPipeClient {
    #[cfg(any(target_os = "windows", unix))]
    pipe: IpcTransport,
    #[allow(dead_code)]
    pub client_id: String,
}

#[cfg(target_os = "windows")]
#[allow(unsafe_code)]
fn wait_pipe_readable(file: &std::fs::File, min_bytes: usize, timeout: Duration) -> io::Result<()> {
    use std::os::windows::io::AsRawHandle;
    use std::time::Instant;
    use windows::Win32::Foundation::HANDLE;
    use windows::Win32::System::Pipes::PeekNamedPipe;

    let deadline = Instant::now() + timeout;
    let handle = HANDLE(file.as_raw_handle() as _);
    loop {
        let mut available: u32 = 0;
        let ok = unsafe { PeekNamedPipe(handle, None, 0, None, Some(&mut available), None) };
        if let Err(e) = ok {
            return Err(io::Error::new(
                io::ErrorKind::BrokenPipe,
                format!("Discord pipe cerrado o inaccesible: {e}"),
            ));
        }
        if available as usize >= min_bytes {
            return Ok(());
        }
        if Instant::now() >= deadline {
            return Err(io::Error::new(
                io::ErrorKind::TimedOut,
                "Timeout leyendo respuesta de Discord IPC",
            ));
        }
        std::thread::sleep(Duration::from_millis(15));
    }
}

#[cfg(any(target_os = "windows", unix))]
fn send_ipc_frame(pipe: &mut IpcTransport, opcode: u32, payload: &str) -> io::Result<()> {
    let payload_bytes = payload.as_bytes();
    let length = u32::try_from(payload_bytes.len()).map_err(|_| {
        io::Error::new(io::ErrorKind::InvalidInput, "Discord IPC payload too large")
    })?;

    pipe.write_all(&opcode.to_le_bytes())?;
    pipe.write_all(&length.to_le_bytes())?;
    pipe.write_all(payload_bytes)?;
    pipe.flush()?;
    Ok(())
}

#[cfg(any(target_os = "windows", unix))]
fn read_ipc_frame_once(pipe: &mut IpcTransport) -> io::Result<(u32, Vec<u8>)> {
    #[cfg(target_os = "windows")]
    wait_pipe_readable(pipe, 8, IPC_IO_TIMEOUT)?;

    let mut header = [0u8; 8];
    pipe.read_exact(&mut header)?;
    let opcode = u32::from_le_bytes([header[0], header[1], header[2], header[3]]);
    let length = u32::from_le_bytes([header[4], header[5], header[6], header[7]]) as usize;
    if length > 65536 {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "Discord IPC frame too large",
        ));
    }

    #[cfg(target_os = "windows")]
    if length > 0 {
        wait_pipe_readable(pipe, length, IPC_IO_TIMEOUT)?;
    }

    let mut payload = vec![0u8; length];
    if length > 0 {
        pipe.read_exact(&mut payload)?;
    }
    Ok((opcode, payload))
}

#[cfg(any(target_os = "windows", unix))]
fn read_ipc_frame(pipe: &mut IpcTransport) -> io::Result<(u32, Vec<u8>)> {
    for _ in 0..4 {
        let (opcode, payload) = read_ipc_frame_once(pipe)?;
        match opcode {
            OPCODE_PING => {
                let text = String::from_utf8_lossy(&payload);
                send_ipc_frame(pipe, OPCODE_PONG, &text)?;
            }
            OPCODE_CLOSE => {
                return Err(io::Error::new(
                    io::ErrorKind::ConnectionReset,
                    "Discord IPC cerró la conexión",
                ));
            }
            _ => return Ok((opcode, payload)),
        }
    }
    Err(io::Error::new(
        io::ErrorKind::TimedOut,
        "Demasiados frames PING sin respuesta de Discord IPC",
    ))
}

#[cfg(any(target_os = "windows", unix))]
fn open_and_handshake(mut pipe: IpcTransport, client_id: &str) -> Option<DiscordPipeClient> {
    let handshake_payload = json!({
        "v": 1,
        "client_id": client_id
    })
    .to_string();

    if send_ipc_frame(&mut pipe, OPCODE_HANDSHAKE, &handshake_payload).is_err() {
        return None;
    }
    let (opcode, payload) = read_ipc_frame(&mut pipe).ok()?;
    if opcode != OPCODE_FRAME {
        return None;
    }
    let val: serde_json::Value = serde_json::from_slice(&payload).ok()?;
    if val.get("evt").and_then(|v| v.as_str()) != Some("READY") {
        return None;
    }
    Some(DiscordPipeClient {
        pipe,
        client_id: client_id.to_string(),
    })
}

impl DiscordPipeClient {
    pub fn connect(client_id: &str) -> Option<Self> {
        #[cfg(target_os = "windows")]
        {
            use std::fs::OpenOptions;
            for i in 0..10 {
                let pipe_path = format!(r"\\.\pipe\discord-ipc-{}", i);
                if let Ok(file) = OpenOptions::new().read(true).write(true).open(&pipe_path) {
                    if let Some(client) = open_and_handshake(file, client_id) {
                        return Some(client);
                    }
                }
            }
            None
        }
        #[cfg(unix)]
        {
            use std::os::unix::net::UnixStream;
            let mut dirs = Vec::new();
            for var in ["XDG_RUNTIME_DIR", "TMPDIR", "TMP", "TEMP"] {
                if let Ok(val) = std::env::var(var) {
                    if !val.trim().is_empty() {
                        dirs.push(std::path::PathBuf::from(&val));
                        dirs.push(
                            std::path::PathBuf::from(&val).join("app/com.discordapp.Discord"),
                        );
                        dirs.push(std::path::PathBuf::from(&val).join("snap.discord"));
                    }
                }
            }
            dirs.push(std::path::PathBuf::from("/tmp"));

            for dir in dirs {
                for i in 0..10 {
                    let socket_path = dir.join(format!("discord-ipc-{}", i));
                    if let Ok(stream) = UnixStream::connect(&socket_path) {
                        let _ = stream.set_read_timeout(Some(IPC_IO_TIMEOUT));
                        let _ = stream.set_write_timeout(Some(IPC_IO_TIMEOUT));
                        if let Some(client) = open_and_handshake(stream, client_id) {
                            return Some(client);
                        }
                    }
                }
            }
            None
        }
        #[cfg(not(any(target_os = "windows", unix)))]
        {
            let _ = client_id;
            None
        }
    }

    pub fn update_presence(
        &mut self,
        state: &str,
        details: &str,
        start_timestamp: Option<u64>,
    ) -> io::Result<()> {
        #[cfg(not(any(target_os = "windows", unix)))]
        let _ = (state, details, start_timestamp);
        #[cfg(any(target_os = "windows", unix))]
        {
            let mut activity = json!({
                "state": state,
                "details": details,
                "assets": {
                    "large_image": "crystaltides_logo",
                    "large_text": "CrystalTides SMP",
                    "small_image": "crystal_gem",
                    "small_text": "Lite Launcher"
                }
            });

            if let Some(start) = start_timestamp {
                activity["timestamps"] = json!({ "start": start });
            }

            let payload = json!({
                "cmd": "SET_ACTIVITY",
                "args": {
                    "pid": std::process::id(),
                    "activity": activity
                },
                "nonce": next_nonce()
            })
            .to_string();

            send_ipc_frame(&mut self.pipe, OPCODE_FRAME, &payload)?;
            let _ = read_ipc_frame(&mut self.pipe)?;
        }
        Ok(())
    }

    pub fn clear_presence(&mut self) -> io::Result<()> {
        #[cfg(any(target_os = "windows", unix))]
        {
            let payload = json!({
                "cmd": "SET_ACTIVITY",
                "args": {
                    "pid": std::process::id(),
                    "activity": null
                },
                "nonce": next_nonce()
            })
            .to_string();

            send_ipc_frame(&mut self.pipe, OPCODE_FRAME, &payload)?;
            let _ = read_ipc_frame(&mut self.pipe)?;
        }
        Ok(())
    }
}

pub enum DiscordRpcCommand {
    SetPresence {
        state: String,
        details: String,
        start_timestamp: Option<u64>,
    },
    ClearPresence,
}

static RPC_CHANNEL: Mutex<Option<std::sync::mpsc::SyncSender<DiscordRpcCommand>>> =
    Mutex::new(None);

fn spawn_rpc_worker() -> Result<std::sync::mpsc::SyncSender<DiscordRpcCommand>, String> {
    let (tx, rx) = std::sync::mpsc::sync_channel::<DiscordRpcCommand>(16);
    std::thread::Builder::new()
        .name("discord-rpc-worker".to_string())
        .spawn(move || {
            let mut client: Option<DiscordPipeClient> = None;
            while let Ok(cmd) = rx.recv() {
                match cmd {
                    DiscordRpcCommand::SetPresence {
                        state,
                        details,
                        start_timestamp,
                    } => {
                        if client.is_none() {
                            client = DiscordPipeClient::connect(DEFAULT_DISCORD_APP_ID);
                        }

                        if let Some(ref mut c) = client {
                            if let Err(e) = c.update_presence(&state, &details, start_timestamp) {
                                crate::logger::log(
                                    "WARN",
                                    "DiscordRPC",
                                    &format!("Error enviando presencia a Discord IPC ({}). Reintentando reconexión...", e),
                                );
                                client = DiscordPipeClient::connect(DEFAULT_DISCORD_APP_ID);
                                if let Some(ref mut c2) = client {
                                    if c2.update_presence(&state, &details, start_timestamp).is_err() {
                                        client = None;
                                    }
                                }
                            }
                        }
                    }
                    DiscordRpcCommand::ClearPresence => {
                        if let Some(ref mut c) = client {
                            if c.clear_presence().is_err() {
                                client = None;
                            }
                        }
                    }
                }
            }
        })
        .map_err(|e| {
            let msg = format!("Error iniciando hilo de Discord RPC: {}", e);
            crate::logger::log("ERROR", "DiscordRPC", &msg);
            msg
        })?;
    Ok(tx)
}

fn send_rpc_command(cmd: DiscordRpcCommand) -> Result<(), String> {
    let mut guard = RPC_CHANNEL.lock().unwrap_or_else(|e| e.into_inner());
    let sender = match guard.as_ref() {
        Some(tx) => tx.clone(),
        None => {
            let tx = spawn_rpc_worker()?;
            *guard = Some(tx.clone());
            tx
        }
    };
    drop(guard);

    match sender.try_send(cmd) {
        Ok(()) => Ok(()),
        Err(std::sync::mpsc::TrySendError::Full(_)) => {
            crate::logger::log(
                "WARN",
                "DiscordRPC",
                "Cola de comandos de Discord RPC llena; descartando actualización.",
            );
            Ok(())
        }
        Err(std::sync::mpsc::TrySendError::Disconnected(retry_cmd)) => {
            let mut guard = RPC_CHANNEL.lock().unwrap_or_else(|e| e.into_inner());
            let new_tx = spawn_rpc_worker()?;
            *guard = Some(new_tx.clone());
            drop(guard);
            let _ = new_tx.try_send(retry_cmd);
            Ok(())
        }
    }
}

pub fn set_discord_presence_sync(
    state: String,
    details: String,
    is_playing: bool,
) -> Result<(), String> {
    let start_timestamp = if is_playing {
        let now_secs = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();
        match PLAY_START_TIMESTAMP.compare_exchange(0, now_secs, Ordering::SeqCst, Ordering::SeqCst)
        {
            Ok(_) => Some(now_secs),
            Err(existing) => Some(existing),
        }
    } else {
        PLAY_START_TIMESTAMP.store(0, Ordering::SeqCst);
        None
    };

    send_rpc_command(DiscordRpcCommand::SetPresence {
        state,
        details,
        start_timestamp,
    })
}

#[tauri::command]
pub async fn set_discord_presence(
    state: String,
    details: String,
    is_playing: bool,
) -> Result<(), String> {
    tokio::task::spawn_blocking(move || set_discord_presence_sync(state, details, is_playing))
        .await
        .map_err(|e| e.to_string())?
}

pub fn clear_discord_presence_sync() -> Result<(), String> {
    PLAY_START_TIMESTAMP.store(0, Ordering::SeqCst);
    send_rpc_command(DiscordRpcCommand::ClearPresence)
}

#[tauri::command]
pub async fn clear_discord_presence() -> Result<(), String> {
    tokio::task::spawn_blocking(clear_discord_presence_sync)
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_play_start_timestamp_lifecycle() {
        PLAY_START_TIMESTAMP.store(0, Ordering::SeqCst);
        assert_eq!(PLAY_START_TIMESTAMP.load(Ordering::SeqCst), 0);

        let t1 = 12345678u64;
        PLAY_START_TIMESTAMP.store(t1, Ordering::SeqCst);
        assert_eq!(PLAY_START_TIMESTAMP.load(Ordering::SeqCst), t1);

        let _ = clear_discord_presence_sync();
        assert_eq!(PLAY_START_TIMESTAMP.load(Ordering::SeqCst), 0);
    }
}
