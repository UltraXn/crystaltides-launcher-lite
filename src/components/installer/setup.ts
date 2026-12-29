import { invoke } from '@tauri-apps/api/core';

/** Pasos que anuncia el backend (`setup-step`). */
export type SetupStep = 'folder' | 'files' | 'shortcuts' | 'registry';

export interface SetupError {
  /** Paso en el que se detuvo, o null si no llegó a tocar nada. */
  step: SetupStep | null;
  message: string;
}

/** Instalar y desinstalar fallan con un `SetupError`; cualquier otro error llega como texto. */
export function toSetupError(error: unknown): SetupError {
  const { step, message } = (error ?? {}) as Partial<SetupError>;
  if (typeof message !== 'string') return { step: null, message: String(error) };
  return { step: step ?? null, message };
}

export type InstallProblem = 'denied' | 'busy' | 'full' | 'folder' | 'unknown';

/** Códigos de Windows que tienen una explicación propia. */
const WINDOWS_ERRORS: Record<string, InstallProblem> = {
  5: 'denied',
  32: 'busy',
  33: 'busy',
  39: 'full',
  112: 'full',
};

export function getInstallProblem({ step, message }: SetupError): InstallProblem {
  const code = /\(os error (\d+)\)/.exec(message)?.[1];
  if (code) return WINDOWS_ERRORS[code] ?? 'unknown';
  // Sin código de Windows, quien rechazó la carpeta fue el propio launcher
  return step === 'folder' ? 'folder' : 'unknown';
}

/** Avance de la línea al ir por `step`: solo se completa cuando termina el último paso. */
export function getStepProgress(steps: readonly SetupStep[], step: SetupStep): number {
  return (steps.indexOf(step) + 0.8) / steps.length;
}

export const withSlashes = (path: string) => path.replace(/\\/g, '/');

export async function closeSetup(): Promise<void> {
  try {
    await invoke('close_app');
  } catch {
    window.close();
  }
}
