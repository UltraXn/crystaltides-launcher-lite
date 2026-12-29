import { useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { toSetupError, type SetupError, type SetupStep } from './setup';

/** El trabajo dura milisegundos: cada paso se ve al menos este tiempo para que se pueda leer. */
const MIN_STEP_MS = 450;

const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

type SetupRun<Step> =
  | { status: 'idle' }
  | { status: 'running'; step: Step }
  | { status: 'failed'; error: SetupError }
  | { status: 'done' };

/** Ejecuta una instalación o desinstalación y va mostrando sus pasos en orden. */
export function useSetupRun<Step extends SetupStep>(steps: readonly Step[]) {
  const [run, setRun] = useState<SetupRun<Step>>({ status: 'idle' });

  const start = async (work: () => Promise<void>) => {
    setRun({ status: 'running', step: steps[0] });

    let shown = Promise.resolve();
    const show = (step: Step) => {
      shown = shown.then(() => {
        setRun({ status: 'running', step });
        return pause(MIN_STEP_MS);
      });
    };

    let stopListening = () => {};
    try {
      if ('__TAURI_INTERNALS__' in window) {
        stopListening = await listen<Step>('setup-step', (event) => show(event.payload));
        await work();
      } else {
        // `?preview=install` en el navegador: recorre los pasos sin instalar nada
        steps.forEach(show);
      }
      await shown;
      setRun({ status: 'done' });
    } catch (error) {
      await shown;
      setRun({ status: 'failed', error: toSetupError(error) });
    } finally {
      stopListening();
    }
  };

  return { run, start, reset: () => setRun({ status: 'idle' }) };
}
