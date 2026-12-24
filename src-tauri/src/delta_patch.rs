use qbsdiff::Bspatch;
use sha1::{Digest, Sha1};
use std::fs::{self, File};
use std::io::{self, BufWriter, Read, Write};
use std::path::Path;

const MAX_PATCH_TARGET_SIZE: u64 = 512 * 1024 * 1024; // 512 MB límite anti-OOM

/// Origen, parche y destino tienen que estar en raíces autorizadas: con un parche vacío,
/// `apply_binary_patch` copia el origen al destino tal cual.
fn validate_patch_path(file_path: &str, param_name: &str) -> Result<std::path::PathBuf, String> {
    crate::paths::validate_safe_file_path(file_path).map_err(|e| format!("{}: {}", param_name, e))
}

fn read_regular_bounded(path: &Path, label: &str) -> Result<Vec<u8>, String> {
    let file = File::open(path).map_err(|e| format!("Error abriendo {}: {}", label, e))?;
    let meta = file
        .metadata()
        .map_err(|e| format!("Error obteniendo metadata de {}: {}", label, e))?;
    if !meta.is_file() {
        return Err(format!("{} debe ser un archivo regular.", label));
    }
    if meta.len() > MAX_PATCH_TARGET_SIZE {
        return Err(format!(
            "Tamaño de {} ({:.2} MB) excede el límite máximo de seguridad permitido (512 MB)",
            label,
            meta.len() as f64 / (1024.0 * 1024.0)
        ));
    }
    let mut buf = Vec::with_capacity((meta.len() as usize).min(16 * 1024 * 1024));
    file.take(MAX_PATCH_TARGET_SIZE + 1)
        .read_to_end(&mut buf)
        .map_err(|e| format!("Error leyendo {}: {}", label, e))?;
    if buf.len() as u64 > MAX_PATCH_TARGET_SIZE {
        return Err(format!(
            "Tamaño de {} excede el límite máximo de seguridad permitido (512 MB)",
            label
        ));
    }
    Ok(buf)
}

struct BoundedHashingWriter<W: Write> {
    inner: W,
    written: u64,
    limit: u64,
    hasher: Option<Sha1>,
}

impl<W: Write> BoundedHashingWriter<W> {
    fn new(inner: W, limit: u64, compute_sha1: bool) -> Self {
        Self {
            inner,
            written: 0,
            limit,
            hasher: compute_sha1.then(Sha1::new),
        }
    }

    fn finish(mut self) -> io::Result<(W, u64, Option<String>)> {
        self.inner.flush()?;
        let hash = self.hasher.map(|h| hex::encode(h.finalize()));
        Ok((self.inner, self.written, hash))
    }
}

impl<W: Write> Write for BoundedHashingWriter<W> {
    fn write(&mut self, buf: &[u8]) -> io::Result<usize> {
        let next = self
            .written
            .checked_add(buf.len() as u64)
            .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidData, "Overflow de tamaño de parche"))?;
        if next > self.limit {
            return Err(io::Error::new(
                io::ErrorKind::FileTooLarge,
                "La salida del parche excede el límite máximo permitido (512 MB)",
            ));
        }
        self.inner.write_all(buf)?;
        if let Some(ref mut hasher) = self.hasher {
            hasher.update(buf);
        }
        self.written = next;
        Ok(buf.len())
    }

    fn flush(&mut self) -> io::Result<()> {
        self.inner.flush()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_delta_patch_edge_cases() {
        // Ensures apply_binary_patch gracefully handles non-existent files
        let result = apply_binary_patch_sync(
            "nonexistent_source.jar",
            "nonexistent_patch.patch",
            "target.jar",
            None,
        );
        assert!(result.is_err());
    }

    #[test]
    fn test_delta_patch_rejects_paths_outside_authorized_roots() {
        let temp = tempfile::tempdir().expect("tempdir");
        let inside = |name: &str| temp.path().join(name).to_string_lossy().to_string();
        std::fs::write(inside("base.jar"), b"base").expect("write base");
        std::fs::write(inside("p.patch"), b"patch").expect("write patch");

        #[cfg(target_os = "windows")]
        let outside = r"C:\Windows\System32\drivers\etc\hosts";
        #[cfg(not(target_os = "windows"))]
        let outside = "/etc/hosts";

        // Leer un archivo del sistema como origen o escribirlo como destino
        let err = apply_binary_patch_sync(outside, &inside("p.patch"), &inside("out.jar"), None)
            .unwrap_err();
        assert!(err.starts_with("source_file:"), "{err}");
        let err = apply_binary_patch_sync(&inside("base.jar"), &inside("p.patch"), outside, None)
            .unwrap_err();
        assert!(err.starts_with("target_file:"), "{err}");
    }

    #[test]
    fn test_bounded_hashing_writer_enforces_limit() {
        let mut sink = Vec::new();
        let mut writer = BoundedHashingWriter::new(&mut sink, 8, true);
        assert!(writer.write_all(b"12345678").is_ok());
        assert!(writer.write_all(b"9").is_err());
    }
}

/// Aplica un parche binario delta BSDIFF sobre un archivo base escribiendo por streaming en archivo temporal seguro
pub fn apply_binary_patch_sync(
    source_file: &str,
    patch_file: &str,
    target_file: &str,
    expected_sha1: Option<String>,
) -> Result<(), String> {
    let source_path = validate_patch_path(source_file, "source_file")?;
    let patch_path = validate_patch_path(patch_file, "patch_file")?;
    let target_path = validate_patch_path(target_file, "target_file")?;

    let source_bytes = read_regular_bounded(&source_path, "archivo base")?;
    let patch_bytes = read_regular_bounded(&patch_path, "archivo de parche")?;

    let patcher = Bspatch::new(&patch_bytes)
        .map_err(|e| format!("Error inicializando descompresor bspatch: {}", e))?;

    let hint_size = patcher.hint_target_size();
    if hint_size > MAX_PATCH_TARGET_SIZE {
        return Err(format!(
            "Tamaño objetivo del parche ({:.2} MB) excede el límite máximo de seguridad permitido (512 MB)",
            hint_size as f64 / (1024.0 * 1024.0)
        ));
    }

    let parent = target_path
        .parent()
        .ok_or_else(|| "La ruta de destino no tiene directorio padre válido.".to_string())?;
    fs::create_dir_all(parent)
        .map_err(|e| format!("Error creando directorio destino: {}", e))?;

    let temp_file = tempfile::NamedTempFile::new_in(parent)
        .map_err(|e| format!("Error creando archivo temporal de parche: {}", e))?;
    let writer = BoundedHashingWriter::new(
        BufWriter::new(temp_file),
        MAX_PATCH_TARGET_SIZE,
        expected_sha1.is_some(),
    );

    let mut writer = writer;
    patcher
        .apply(&source_bytes, &mut writer)
        .map_err(|e| format!("Error aplicando parche delta bsdiff: {}", e))?;

    let (buf_writer, written_bytes, actual_hash) = writer
        .finish()
        .map_err(|e| format!("Error finalizando escritura del parche: {}", e))?;
    let temp_file = buf_writer
        .into_inner()
        .map_err(|e| format!("Error vaciando buffer de parche: {}", e))?;

    // Validar hash SHA-1 antes de persistir el archivo final
    if let (Some(expected), Some(actual)) = (expected_sha1, actual_hash) {
        if !actual.eq_ignore_ascii_case(&expected) {
            return Err(format!(
                "Verificación de integridad fallida: SHA-1 esperado {}, pero se obtuvo {}",
                expected, actual
            ));
        }
    }

    // Reemplazo atómico (no sigue symlinks en destino y limpia el temporal si falla)
    temp_file
        .persist(&target_path)
        .map_err(|e| format!("Error renombrando a archivo destino: {}", e.error))?;

    crate::logger::log(
        "INFO",
        "DeltaPatch",
        &format!(
            "Parche binario aplicado exitosamente: {} ({} bytes)",
            target_file, written_bytes
        ),
    );

    Ok(())
}

/// Aplica un parche binario delta BSDIFF sobre un archivo base de forma ultra-rápida en memoria
#[tauri::command]
pub async fn apply_binary_patch(
    source_file: String,
    patch_file: String,
    target_file: String,
    expected_sha1: Option<String>,
) -> Result<(), String> {
    tokio::task::spawn_blocking(move || {
        apply_binary_patch_sync(&source_file, &patch_file, &target_file, expected_sha1)
    })
    .await
    .map_err(|e| e.to_string())?
}
