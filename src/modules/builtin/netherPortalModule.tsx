import React, { useState } from 'react';
import { Compass, Copy, Check } from '../../components/icons';
import { ChoiceGroup } from '../../components/common/ChoiceGroup';
import type { LauncherModule } from '../types';
import { useT } from '../../store/launcherStore';
import { uiText } from '../../i18n/uiText';

type Dimension = 'Nether' | 'Overworld';
type Axis = 'x' | 'y' | 'z';

const AXES: Axis[] = ['x', 'y', 'z'];

/** Radio, en bloques, en el que el juego busca un portal ya construido en cada dimensión. */
const LINK_RADIUS: Record<Dimension, number> = { Nether: 16, Overworld: 128 };

const toTarget = (value: string, target: Dimension): number => {
  const block = Number(value) || 0;
  return Math.floor(target === 'Nether' ? block / 8 : block * 8);
};

const NetherPortalModalContent: React.FC = () => {
  const t = useT();
  const [target, setTarget] = useState<Dimension>('Nether');
  const [coords, setCoords] = useState<Record<Axis, string>>({ x: '1000', y: '64', z: '1000' });
  const [copied, setCopied] = useState(false);

  const labels: Record<Axis, string> = { x: t.ui.coordX, y: t.ui.coordY, z: t.ui.coordZ };
  const result: Record<Axis, number> = {
    x: toTarget(coords.x, target),
    y: Number(coords.y) || 0,
    z: toTarget(coords.z, target),
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(`/tp @s ${result.x} ${result.y} ${result.z}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <ChoiceGroup
        label={t.ui.portalDirection}
        value={target}
        options={[
          { value: 'Nether', label: t.ui.toNether },
          { value: 'Overworld', label: t.ui.toOverworld },
        ]}
        onChange={setTarget}
      />

      <div className="ui-field">
        <span>{target === 'Nether' ? t.ui.overworldCoords : t.ui.netherCoords}</span>
        <div className="portal-coords">
          {AXES.map((axis) => (
            <label key={axis}>
              <span aria-hidden="true">{axis.toUpperCase()}</span>
              <input
                type="number"
                className="ui-input"
                aria-label={labels[axis]}
                value={coords[axis]}
                onChange={(e) => setCoords({ ...coords, [axis]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </div>

      <div className="ui-field">
        <span>{t.ui.buildPortalAt.replace('{dimension}', target)}</span>
        <div className="ui-row">
          <output className="portal-result">
            {AXES.map((axis) => (
              <span key={axis}>
                {axis.toUpperCase()} <strong>{result[axis]}</strong>
              </span>
            ))}
          </output>
          <button type="button" className="ui-btn" onClick={handleCopy}>
            {copied ? <Check size={18} /> : <Copy size={18} />}
            {copied ? t.ui.commandCopied : t.ui.copyTpCommand}
          </button>
        </div>
        <p className="ui-field-hint">
          {t.ui.linkRule.replace('{radius}', String(LINK_RADIUS[target]))}
        </p>
      </div>
    </>
  );
};

export const NetherPortalModule: LauncherModule = {
  id: 'ct.nether-portal-calc',
  get name() {
      return uiText().netherCalcShort;
    },
  version: '1.0.0',
  get description() {
      return uiText().netherCalcDesc;
    },
  author: 'CrystalTides Core',
  category: 'tools',
  slots: {
    dockButton: {
      id: 'nether-calc',
      icon: <Compass size={24} />,
      get label() {
      return uiText().portals;
    },
      get tooltip() {
      return uiText().netherCalc;
    },
      onClick: (ctx) => {
        ctx.openModuleModal('ct.nether-portal-calc');
      },
    },
    modal: {
      id: 'nether-calc-modal',
      get title() {
      return uiText().netherCalc;
    },
      width: '460px',
      component: NetherPortalModalContent,
    },
  },
};
