import { describe, it, expect } from 'vitest';
import { sanitizeJvmArgs } from '../launcherService';
import { getJavaVersionForMinecraft } from '../javaService';

describe('argumentos JVM del usuario', () => {
  it('sustituyen al valor por defecto del launcher', () => {
    const user = '-XX:MaxGCPauseMillis=200 -Dfoo="a b"';
    const raw = ['-Xmx8G', '-XX:+UseG1GC', '-XX:MaxGCPauseMillis=50', '-Dfoo=x'];
    const args = sanitizeJvmArgs([...raw, '-XX:MaxGCPauseMillis=200', '-Dfoo=a b'], user);
    expect(args).toEqual(['-Xmx8G', '-XX:+UseG1GC', '-XX:MaxGCPauseMillis=200', '-Dfoo=a b']);
  });
});

describe('Java que pide NeoForge', () => {
  it.each([
    ['26.3', 25],
    ['neoforge-26.3.0.94', 25],
    ['1.21.1', 21],
    ['1.20.6', 21],
    ['1.20.4', 17],
    ['1.20.1', 17],
  ])('Minecraft %s con NeoForge usa Java %i', (mc, java) => {
    expect(getJavaVersionForMinecraft(mc, 'neoforge')).toBe(java);
  });
});
