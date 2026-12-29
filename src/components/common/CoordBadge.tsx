import React from 'react';
import { AlertTriangle } from '../icons';
import { useT } from '../../store/launcherStore';

interface CoordBadgeProps {
  pos: { x: number; y: number };
  isColliding: boolean;
}

/** Posición de lo que se está arrastrando en el editor, y aviso si no cabe ahí. */
export const CoordBadge: React.FC<CoordBadgeProps> = ({ pos, isColliding }) => {
  const t = useT();
  const isNearTop = pos.y <= 10;
  return (
    <output className={`hud-badge ${isNearTop ? 'below' : ''} ${isColliding ? 'is-error' : ''}`}>
      {isColliding && (
        <>
          <AlertTriangle size={14} />
          {t.hudEditor.collision}
        </>
      )}
      <span>
        X {pos.x} % · Y {pos.y} %
      </span>
    </output>
  );
};
