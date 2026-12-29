//! Lee del jar de Minecraft ya instalado las texturas de los bloques que se
//! ofrecen como icono de instancia. No se distribuye ninguna textura con el launcher.

use base64::{engine::general_purpose::STANDARD, Engine as _};
use std::collections::HashMap;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

const BLOCK_DIR: &str = "assets/minecraft/textures/block";
const MAX_TEXTURE_BYTES: u64 = 256 * 1024;
const TEXTURES: [&str; 9] = [
    "grass_block_top",
    "grass_block_side",
    "grass_block_side_overlay",
    "grass_block_snow",
    "snow",
    "oak_planks",
    "cobblestone",
    "diamond_block",
    "magma",
];

/// Texturas en PNG codificado en base64. Vacío si todavía no hay ningún jar moderno.
pub fn read_block_textures() -> HashMap<String, String> {
    installed_client_jars()
        .iter()
        .find_map(|jar| read_from_jar(jar))
        .unwrap_or_default()
}

fn installed_client_jars() -> Vec<PathBuf> {
    let mut roots = Vec::new();
    if let Some(home) = dirs::home_dir() {
        roots.push(home.join(".crystaltides").join("versions"));
    }
    if let Some(data) = dirs::data_dir() {
        roots.push(data.join(".minecraft").join("versions"));
    }
    roots
        .iter()
        .filter_map(|root| fs::read_dir(root).ok())
        .flat_map(|entries| entries.flatten())
        .map(|entry| {
            let name = entry.file_name().to_string_lossy().to_string();
            entry.path().join(format!("{name}.jar"))
        })
        .filter(|jar| jar.is_file())
        .collect()
}

/// `None` si al jar le falta alguna textura (perfiles de loader o versiones antiguas).
fn read_from_jar(jar: &Path) -> Option<HashMap<String, String>> {
    let mut archive = zip::ZipArchive::new(fs::File::open(jar).ok()?).ok()?;
    TEXTURES
        .iter()
        .map(|name| {
            let entry = archive.by_name(&format!("{BLOCK_DIR}/{name}.png")).ok()?;
            let mut bytes = Vec::new();
            entry.take(MAX_TEXTURE_BYTES).read_to_end(&mut bytes).ok()?;
            Some((name.to_string(), STANDARD.encode(bytes)))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn write_jar(path: &Path, names: &[&str]) {
        let mut jar = zip::ZipWriter::new(fs::File::create(path).unwrap());
        for name in names {
            jar.start_file(
                format!("{BLOCK_DIR}/{name}.png"),
                zip::write::SimpleFileOptions::default(),
            )
            .unwrap();
            jar.write_all(name.as_bytes()).unwrap();
        }
        jar.finish().unwrap();
    }

    #[test]
    fn reads_every_texture_and_skips_incomplete_jars() {
        let dir = std::env::temp_dir().join(format!("ct-textures-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let full = dir.join("full.jar");
        let partial = dir.join("partial.jar");
        write_jar(&full, &TEXTURES);
        write_jar(&partial, &TEXTURES[..2]);

        let textures = read_from_jar(&full).unwrap();
        assert_eq!(textures.len(), TEXTURES.len());
        assert_eq!(textures["magma"], STANDARD.encode("magma"));
        assert!(read_from_jar(&partial).is_none());

        fs::remove_dir_all(&dir).unwrap();
    }
}
