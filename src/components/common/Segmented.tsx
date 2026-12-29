import React from 'react';
import { canAnimate, EASE_OUT } from '../../utils/motion';

const DURATION = 280;

interface Thumb {
  button: HTMLElement;
  left: number;
  width: number;
}

/**
 * Fila de opciones cuya marca se desliza hasta la elegida. La marca es el `::before` del botón
 * pulsado, así que en reposo no hay nada que medir ni recalcular.
 */
export class Segmented extends React.Component<React.ComponentProps<'fieldset'>> {
  private readonly group = React.createRef<HTMLFieldSetElement>();

  private pressed() {
    return this.group.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? null;
  }

  // Lee también lo que lleve recorrido, para cambiar de opción a mitad del camino sin saltos
  getSnapshotBeforeUpdate(): Thumb | null {
    if (!canAnimate()) return null;
    const button = this.pressed();
    if (!button) return null;
    const { translate, width } = getComputedStyle(button, '::before');
    return {
      button,
      left: button.offsetLeft + (Number.parseFloat(translate) || 0),
      width: Number.parseFloat(width) || button.offsetWidth,
    };
  }

  componentDidUpdate(_props: unknown, _state: unknown, from: Thumb | null) {
    const button = this.pressed();
    if (!from || !button || button === from.button) return;
    button.animate(
      {
        translate: [`${from.left - button.offsetLeft}px 0px`, '0px 0px'],
        width: [`${from.width}px`, `${button.offsetWidth}px`],
      },
      { duration: DURATION, easing: EASE_OUT, pseudoElement: '::before' },
    );
  }

  render() {
    return <fieldset ref={this.group} className="ui-segmented" {...this.props} />;
  }
}
