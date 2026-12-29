import { getLauncherState } from '../store/launcherStore';

export const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';

/** Las reglas de index.css no alcanzan a `element.animate`: hay que preguntarlo antes. */
export const canAnimate = () =>
  typeof Element.prototype.animate === 'function' &&
  !getLauncherState().settings.disableAnimations &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
