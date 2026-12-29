import React from 'react';
import type { DockLayoutMode } from '../store/launcherStore';
import { canAnimate, EASE_OUT } from '../utils/motion';

const DURATION = 460;
const STAGGER = 24;

interface Surface {
  rect: DOMRect;
  backgroundColor: string;
  borderRadius: string;
  boxShadow: string;
}

interface Snapshot {
  bar: Surface | null;
  buttons: Map<string, Surface>;
}

interface DockLayoutTransitionProps {
  mode: DockLayoutMode;
  dockRef: React.RefObject<HTMLDivElement | null>;
  buttonRefs: React.RefObject<Record<string, HTMLButtonElement | null>>;
  children: React.ReactNode;
}

const readSurface = (el: HTMLElement): Surface => {
  const { backgroundColor, borderRadius, boxShadow } = getComputedStyle(el);
  return { rect: el.getBoundingClientRect(), backgroundColor, borderRadius, boxShadow };
};

/** El botón sale de donde estaba y toma poco a poco la superficie que le toca en el modo nuevo. */
const travel = (button: HTMLButtonElement, from: Surface, delay: number) => {
  const to = button.getBoundingClientRect();
  if (to.width === 0 || to.height === 0) return;
  const dx = from.rect.left + from.rect.width / 2 - (to.left + to.width / 2);
  const dy = from.rect.top + from.rect.height / 2 - (to.top + to.height / 2);
  const timing: KeyframeAnimationOptions = {
    duration: DURATION,
    delay,
    easing: EASE_OUT,
    fill: 'backwards',
  };

  // `translate` y `scale` se suman al `transform` en línea que centra y gira cada botón
  button.parentElement?.animate(
    {
      translate: [`${dx}px ${dy}px`, '0px 0px'],
      scale: [`${from.rect.width / to.width} ${from.rect.height / to.height}`, '1 1'],
    },
    timing,
  );
  const { backgroundColor, borderRadius, boxShadow } = from;
  button.animate([{ offset: 0, backgroundColor, borderRadius, boxShadow }], timing);
};

/** La barra ya no existe en el modo libre: queda una copia vacía que se desvanece detrás. */
const fadeOutBar = (bar: Surface, container: HTMLElement) => {
  const origin = container.getBoundingClientRect();
  const ghost = document.createElement('div');
  ghost.className = 'dock-bar-ghost';
  Object.assign(ghost.style, {
    left: `${bar.rect.left - origin.left}px`,
    top: `${bar.rect.top - origin.top}px`,
    width: `${bar.rect.width}px`,
    height: `${bar.rect.height}px`,
    backgroundColor: bar.backgroundColor,
    borderRadius: bar.borderRadius,
    boxShadow: bar.boxShadow,
  });
  container.append(ghost);
  const fade = ghost.animate({ opacity: [1, 0] }, { duration: DURATION * 0.7, easing: 'ease-out' });
  fade.onfinish = () => ghost.remove();
  fade.oncancel = () => ghost.remove();
};

const fadeInBar = (dock: HTMLDivElement, buttonCount: number) => {
  dock.animate(
    [
      {
        offset: 0,
        backgroundColor: 'transparent',
        borderColor: 'transparent',
        boxShadow: 'none',
        backdropFilter: 'blur(0px)',
      },
    ],
    { duration: DURATION, easing: 'ease-out' },
  );
  // Mientras llegan, los botones están fuera de la barra: no se pueden recortar
  dock.animate(
    { overflow: ['visible', 'visible'] },
    { duration: DURATION + STAGGER * buttonCount },
  );
  dock
    .querySelector('.dock-shared-bg')
    ?.animate([{ offset: 0, opacity: 0 }], { duration: DURATION, easing: 'ease-out' });
};

/**
 * Anima el cambio entre barra unida y botones libres. Los dos modos son árboles distintos, así que
 * hay que medir los botones antes de que React quite los viejos: solo lo permite
 * `getSnapshotBeforeUpdate`, que no tiene equivalente en hooks.
 */
export class DockLayoutTransition extends React.Component<DockLayoutTransitionProps> {
  getSnapshotBeforeUpdate(prev: DockLayoutTransitionProps): Snapshot | null {
    if (prev.mode === this.props.mode || !canAnimate()) return null;
    const { dockRef, buttonRefs } = this.props;
    const buttons = new Map<string, Surface>();
    for (const [id, button] of Object.entries(buttonRefs.current)) {
      if (button) buttons.set(id, readSurface(button));
    }
    return { bar: dockRef.current && readSurface(dockRef.current), buttons };
  }

  componentDidUpdate(_prev: DockLayoutTransitionProps, _state: unknown, before: Snapshot | null) {
    if (!before) return;
    const { dockRef, buttonRefs } = this.props;
    const moved = [...before.buttons].flatMap(([id, from]) => {
      const button = buttonRefs.current[id];
      return button ? [{ button, from }] : [];
    });

    moved.forEach(({ button, from }, index) => travel(button, from, index * STAGGER));

    if (dockRef.current) {
      fadeInBar(dockRef.current, moved.length);
      return;
    }
    const container = moved[0]?.button.parentElement?.parentElement;
    if (before.bar && container) fadeOutBar(before.bar, container);
  }

  render() {
    return this.props.children;
  }
}
