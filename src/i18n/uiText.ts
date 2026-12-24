import { getTranslation, type Language } from './index';

// El store registra aquí su lector: así este módulo no lo importa y no hay ciclos.
let readLanguage: () => Language = () => 'es';
export const bindUiLanguage = (read: () => Language) => {
  readLanguage = read;
};

/** Textos para datos definidos fuera de un componente: se resuelven al leerlos. */
export const uiText = () => getTranslation(readLanguage()).ui;

/** Nombres de los botones del dock, para datos fuera de un componente. */
export const dockText = () => getTranslation(readLanguage()).dock;
