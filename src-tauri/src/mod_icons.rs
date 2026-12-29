//! Lee el icono que cada mod trae dentro de su propio jar. No descarga nada.

use base64::{engine::general_purpose::STANDARD, Engine as _};
use std::collections::HashMap;
use std::fs;
use std::io::{Read, Seek};
use std::path::Path;
use zip::ZipArchive;

const MAX_ICON_BYTES: u64 = 2 * 1024 * 1024;
const MAX_METADATA_BYTES: u64 = 512 * 1024;

/// `data:` URL del icono de cada mod, por nombre de archivo sin `.disabled`.
pub fn read_mod_icons(target_dir: &str) -> Result<HashMap<String, String>, String> {
    let mods_dir = crate::agent::validate_game_dir(target_dir)?;
    let Ok(entries) = fs::read_dir(&mods_dir) else {
        return Ok(HashMap::new());
    };
    Ok(entries
        .flatten()
        .filter(|entry| entry.file_type().is_ok_and(|ft| ft.is_file()))
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().to_string();
            let base = name.strip_suffix(".disabled").unwrap_or(&name);
            if !base.ends_with(".jar") {
                return None;
            }
            Some((base.to_string(), read_icon(&entry.path())?))
        })
        .collect())
}

fn read_icon(jar: &Path) -> Option<String> {
    let mut archive = ZipArchive::new(fs::File::open(jar).ok()?).ok()?;
    let mut candidates = declared_icons(&mut archive);
    candidates.extend(conventional_icon(&archive));
    candidates.iter().find_map(|path| {
        let bytes = read_entry(&mut archive, path, MAX_ICON_BYTES)?;
        let mime = image_mime(&bytes)?;
        Some(format!("data:{mime};base64,{}", STANDARD.encode(bytes)))
    })
}

/// Iconos que declara el propio mod. `catalogueImageIcon` es cuadrado; `logoFile` suele ser un rótulo.
fn declared_icons<R: Read + Seek>(archive: &mut ZipArchive<R>) -> Vec<String> {
    let mut icons = Vec::new();
    for path in ["META-INF/neoforge.mods.toml", "META-INF/mods.toml"] {
        if let Some(toml) = read_text(archive, path) {
            for key in ["catalogueImageIcon", "logoFile"] {
                icons.extend(toml_string(&toml, key));
            }
        }
    }
    for (path, pointer) in [
        ("fabric.mod.json", "/icon"),
        ("quilt.mod.json", "/quilt_loader/metadata/icon"),
    ] {
        let json = read_text(archive, path)
            .and_then(|text| serde_json::from_str::<serde_json::Value>(&text).ok());
        icons.extend(json.and_then(|value| json_icon(value.pointer(pointer)?)));
    }
    icons
        .into_iter()
        .map(|path| path.trim_start_matches('/').to_string())
        .collect()
}

/// Muchos mods declaran mal la ruta, o no la declaran, pero sí llevan el archivo.
fn conventional_icon<R: Read + Seek>(archive: &ZipArchive<R>) -> Option<String> {
    let rank = |path: &str| {
        let depth = path.matches('/').count();
        match path.rsplit('/').next() {
            Some("icon.png") if depth <= 2 => Some((0, depth)),
            Some("logo.png") if depth <= 2 => Some((1, depth)),
            Some("pack.png") if depth == 0 => Some((2, depth)),
            _ => None,
        }
    };
    archive
        .file_names()
        .flatten()
        .filter_map(|path| Some((rank(&path)?, path.into_owned())))
        .min()
        .map(|(_, path)| path)
}

/// Primer valor de `clave = "texto"`, sin distinguir en qué tabla está.
fn toml_string(toml: &str, key: &str) -> Option<String> {
    toml.lines().find_map(|line| {
        let value = line
            .trim_start()
            .strip_prefix(key)?
            .trim_start()
            .strip_prefix('=')?
            .trim_start();
        let quote = value.chars().next().filter(|c| matches!(c, '"' | '\''))?;
        let text = value[1..].split(quote).next()?;
        (!text.is_empty()).then(|| text.to_string())
    })
}

/// El icono es una ruta o un mapa `tamaño → ruta`; del mapa interesa el más grande.
fn json_icon(value: &serde_json::Value) -> Option<String> {
    if let Some(path) = value.as_str() {
        return Some(path.to_string());
    }
    value
        .as_object()?
        .iter()
        .max_by_key(|(size, _)| size.parse::<u32>().unwrap_or(0))
        .and_then(|(_, path)| path.as_str())
        .map(str::to_string)
}

fn image_mime(bytes: &[u8]) -> Option<&'static str> {
    match bytes {
        [0x89, b'P', b'N', b'G', ..] => Some("image/png"),
        [0xFF, 0xD8, 0xFF, ..] => Some("image/jpeg"),
        [b'G', b'I', b'F', b'8', ..] => Some("image/gif"),
        _ => None,
    }
}

fn read_text<R: Read + Seek>(archive: &mut ZipArchive<R>, path: &str) -> Option<String> {
    let bytes = read_entry(archive, path, MAX_METADATA_BYTES)?;
    Some(String::from_utf8_lossy(&bytes).into_owned())
}

/// `None` si no existe o supera el límite: un PNG cortado se vería roto.
fn read_entry<R: Read + Seek>(
    archive: &mut ZipArchive<R>,
    path: &str,
    limit: u64,
) -> Option<Vec<u8>> {
    let mut bytes = Vec::new();
    archive
        .by_name(path)
        .ok()?
        .take(limit + 1)
        .read_to_end(&mut bytes)
        .ok()?;
    (bytes.len() as u64 <= limit).then_some(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    const PNG: &[u8] = b"\x89PNG\r\n\x1a\n";

    fn icon_of(files: &[(&str, &[u8])]) -> Option<String> {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("mod.jar");
        let mut jar = zip::ZipWriter::new(fs::File::create(&path).unwrap());
        for (name, bytes) in files {
            jar.start_file(*name, zip::write::SimpleFileOptions::default())
                .unwrap();
            jar.write_all(bytes).unwrap();
        }
        jar.finish().unwrap();
        read_icon(&path)
    }

    fn png(tag: &str) -> Vec<u8> {
        [PNG, tag.as_bytes()].concat()
    }

    fn url(tag: &str) -> Option<String> {
        Some(format!(
            "data:image/png;base64,{}",
            STANDARD.encode(png(tag))
        ))
    }

    #[test]
    fn prefers_the_square_icon_over_the_banner() {
        let toml = b"[[mods]]\nlogoFile=\"banner.png\" # rotulo\n[modproperties.x]\n  catalogueImageIcon = \"square.png\"\n";
        let files: [(&str, &[u8]); 3] = [
            ("META-INF/neoforge.mods.toml", toml),
            ("banner.png", &png("banner")),
            ("square.png", &png("square")),
        ];
        assert_eq!(icon_of(&files), url("square"));
    }

    #[test]
    fn reads_the_largest_fabric_icon() {
        let json = br#"{"icon":{"16":"small.png","128":"big.png"}}"#;
        let files: [(&str, &[u8]); 3] = [
            ("fabric.mod.json", json),
            ("small.png", &png("small")),
            ("big.png", &png("big")),
        ];
        assert_eq!(icon_of(&files), url("big"));
    }

    #[test]
    fn falls_back_when_the_declared_path_is_wrong() {
        let files: [(&str, &[u8]); 3] = [
            ("META-INF/neoforge.mods.toml", b"logoFile=\"icon.png\""),
            ("META-INF/icon.png", &png("real")),
            ("assets/x/textures/item/icon.png", &png("item")),
        ];
        assert_eq!(icon_of(&files), url("real"));
    }

    #[test]
    fn ignores_missing_and_non_image_icons() {
        assert_eq!(icon_of(&[("a.class", b"x")]), None);
        assert_eq!(icon_of(&[("icon.png", b"<svg onload=x>")]), None);
    }
}
