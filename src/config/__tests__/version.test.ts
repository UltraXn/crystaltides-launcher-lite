import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../version';

describe('versión del launcher', () => {
  it('coincide con tauri.conf.json y Cargo.toml', () => {
    const conf = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8')) as {
      version: string;
    };
    const cargo = /^version\s*=\s*"([^"]+)"/m.exec(readFileSync('src-tauri/Cargo.toml', 'utf8'));
    expect(conf.version).toBe(APP_VERSION);
    expect(cargo?.[1]).toBe(APP_VERSION);
  });
});
