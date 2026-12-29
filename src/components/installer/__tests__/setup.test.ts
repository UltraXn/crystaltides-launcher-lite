import { describe, expect, it } from 'vitest';
import { getInstallProblem, getStepProgress, toSetupError, withSlashes } from '../setup';

describe('getInstallProblem', () => {
  it.each([
    ['Error al crear directorio: Acceso denegado. (os error 5)', 'denied'],
    ['Error al copiar: el archivo está siendo utilizado por otro proceso. (os error 32)', 'busy'],
    ['Espacio en disco insuficiente. (os error 112)', 'full'],
    ['No se encuentra la ruta especificada. (os error 3)', 'unknown'],
  ])('%s → %s', (message, problem) => {
    expect(getInstallProblem({ step: 'files', message })).toBe(problem);
  });

  it('sin código de Windows, un fallo en el primer paso es de la carpeta elegida', () => {
    const message = "Directorio no autorizado: 'C:/' es demasiado amplio";
    expect(getInstallProblem({ step: 'folder', message })).toBe('folder');
    expect(getInstallProblem({ step: 'registry', message: 'No se pudo abrir la clave' })).toBe(
      'unknown',
    );
  });
});

describe('toSetupError', () => {
  it('respeta el paso que manda el backend y admite cualquier otro error', () => {
    expect(toSetupError({ step: 'files', message: 'x' })).toEqual({ step: 'files', message: 'x' });
    expect(toSetupError(new Error('sin backend'))).toEqual({ step: null, message: 'sin backend' });
    expect(toSetupError('texto suelto')).toEqual({ step: null, message: 'texto suelto' });
    expect(toSetupError(undefined)).toEqual({ step: null, message: 'undefined' });
  });
});

it('la línea avanza con cada paso y no se completa antes de terminar', () => {
  const steps = ['folder', 'files', 'shortcuts', 'registry'] as const;
  expect(steps.map((step) => Math.round(getStepProgress(steps, step) * 100))).toEqual([
    20, 45, 70, 95,
  ]);
});

it('las rutas se muestran con barras normales', () => {
  expect(withSlashes('D:\\Juegos\\CrystalTides')).toBe('D:/Juegos/CrystalTides');
});
