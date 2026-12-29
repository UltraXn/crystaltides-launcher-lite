import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  Info,
  Layers,
  Lock,
  Pencil,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  User,
} from '../../icons';
import {
  type BuiltinDockButtonId,
  type DockButtonId,
  type DockConfig,
  type DockPositionPreset,
  PROTECTED_DOCK_BUTTONS,
  launcherActions,
  useT,
} from '../../../store/launcherStore';
import { ChoiceGroup } from '../../common/ChoiceGroup';
import { CustomColorPicker } from '../../common/CustomColorPicker';
import { isNearOpacity, resolveActiveBtnColor } from '../../../utils/settingsUtils';
import { PLAY_GREEN } from '../../../config/accent';
import { PillGroup, SettingsBlock, SettingsField } from './SettingsControls';

type T = ReturnType<typeof useT>;

export interface SettingsDockSectionProps {
  dockConfig: DockConfig;
  accentColor: string;
  t: T;
}

const OPACITY_PRESETS = [1, 0.7, 0.45] as const;

const BUTTON_ICONS: Record<BuiltinDockButtonId, typeof Info> = {
  instances: Layers,
  about: Info,
  accounts: User,
  settings: SettingsIcon,
  launch: Play,
};

const setPosition = (positionPreset: DockPositionPreset) =>
  launcherActions.setDockConfig({
    positionPreset,
    customCoordinates: positionPreset === 'free' ? { x: 50, y: 50 } : undefined,
  });

const openBarEditor = () => {
  launcherActions.closeModal();
  launcherActions.setEditingHud(true);
};

const DockOptions: React.FC<SettingsDockSectionProps> = ({ dockConfig, accentColor, t }) => {
  const s = t.settings;
  return (
    <SettingsBlock
      title={s.dockCustomizationTitle}
      action={
        <button type="button" className="ui-link" onClick={() => launcherActions.resetDockConfig()}>
          {s.resetDock}
        </button>
      }
    >
      <div className="ui-row">
        <div className="ui-row-text">
          <h4>{s.dockBannerTitle}</h4>
          <p>{s.dockBannerDesc}</p>
        </div>
        <button type="button" className="ui-btn primary" onClick={openBarEditor}>
          {s.enterEditModeBtn}
        </button>
      </div>

      <SettingsField label={s.dockPositionTitle}>
        <ChoiceGroup
          label={s.dockPositionTitle}
          value={dockConfig.positionPreset}
          options={[
            { value: 'top', label: s.posTop },
            { value: 'center', label: s.posCenter },
            { value: 'bottom', label: s.posBottom },
            { value: 'free', label: s.posFree },
          ]}
          onChange={(preset) => {
            if (preset !== dockConfig.positionPreset) setPosition(preset);
          }}
        />
        {dockConfig.positionPreset === 'free' && <p className="ui-field-hint">{s.posFreeTip}</p>}
      </SettingsField>

      <SettingsField label={s.dockScaleTitle}>
        <ChoiceGroup
          label={s.dockScaleTitle}
          value={dockConfig.scale}
          options={[
            { value: 'normal', label: s.dockScaleNormal },
            { value: 'compact', label: s.dockScaleCompact },
          ]}
          onChange={(scale) => launcherActions.setDockConfig({ scale })}
        />
        <ChoiceGroup
          label={s.textLabelsTitle}
          value={dockConfig.showLabels ? 'show' : 'hide'}
          options={[
            { value: 'show', label: s.iconsAndText },
            { value: 'hide', label: s.iconsOnly },
          ]}
          onChange={(choice) => launcherActions.setDockConfig({ showLabels: choice === 'show' })}
        />
      </SettingsField>

      <SettingsField label={s.bgGlassTitle}>
        <ChoiceGroup
          label={s.bgGlassTitle}
          value={OPACITY_PRESETS.find((opacity) => isNearOpacity(dockConfig.bgOpacity, opacity))}
          options={OPACITY_PRESETS.map((opacity) => ({
            value: opacity,
            label: `${Math.round(opacity * 100)} %`,
          }))}
          onChange={(bgOpacity) => launcherActions.setDockConfig({ bgOpacity })}
        />
      </SettingsField>

      <SettingsField label={s.dockBordersTitle}>
        <ChoiceGroup
          label={s.dockBordersTitle}
          value={dockConfig.dockBorderColorMode}
          options={[
            { value: 'subtle', label: s.borderSubtle },
            { value: 'accent', label: s.borderDynamicAccent },
          ]}
          onChange={(dockBorderColorMode) => launcherActions.setDockConfig({ dockBorderColorMode })}
        />
      </SettingsField>

      <SettingsField label={s.startBtnColorTitle}>
        <PillGroup
          value={dockConfig.startBtnColorMode}
          options={[
            { value: 'emerald', label: s.emeraldGreen, color: PLAY_GREEN },
            { value: 'accent', label: s.syncWithAccent, color: accentColor },
          ]}
          onChange={(startBtnColorMode) => launcherActions.setDockConfig({ startBtnColorMode })}
        />
        <CustomColorPicker
          color={dockConfig.customStartBtnColor ?? PLAY_GREEN}
          selected={dockConfig.startBtnColorMode === 'custom'}
          onChange={(customStartBtnColor) =>
            launcherActions.setDockConfig({ startBtnColorMode: 'custom', customStartBtnColor })
          }
        />
      </SettingsField>
    </SettingsBlock>
  );
};

interface DockButtonRowProps {
  id: DockButtonId;
  index: number;
  dockConfig: DockConfig;
  accentColor: string;
  dragState: string;
  dragHandlers: React.HTMLAttributes<HTMLLIElement>;
  t: T;
}

const DockButtonRow: React.FC<DockButtonRowProps> = ({
  id,
  index,
  dockConfig,
  accentColor,
  dragState,
  dragHandlers,
  t,
}) => {
  const s = t.settings;
  const name = id in t.dock ? t.dock[id as BuiltinDockButtonId] : id;
  const Icon = BUTTON_ICONS[id as BuiltinDockButtonId];
  const isVisible = dockConfig.visibleButtons.includes(id);
  const visibilityTitle = isVisible ? s.hideButton : s.showButton;
  const color = resolveActiveBtnColor(
    id,
    dockConfig.customButtonColors,
    dockConfig.startBtnColorMode,
    dockConfig.customStartBtnColor,
    accentColor,
  );

  return (
    <li
      aria-label={name}
      draggable
      className={`ui-row dock-order-row ${isVisible ? '' : 'is-disabled'} ${dragState}`}
      {...dragHandlers}
    >
      <span className="dock-order-grip" title={s.dragToReorder} aria-label={s.dragToReorder}>
        <GripVertical size={18} />
      </span>
      {Icon && <Icon size={18} />}
      <h4 className="ui-row-text">{name}</h4>

      <div className="ui-row-actions">
        {dockConfig.customButtonColors?.[id] && (
          <button
            type="button"
            className="ui-icon-btn"
            title={s.resetThemeColor}
            aria-label={s.resetThemeColor}
            onClick={() => launcherActions.setButtonColor(id, null)}
          >
            <RotateCcw size={18} />
          </button>
        )}
        <CustomColorPicker
          variant="icon"
          color={color}
          label={s.paintBtn}
          onChange={(hex) => launcherActions.setButtonColor(id, hex)}
        />
        <button
          type="button"
          className="ui-icon-btn"
          title={s.customizeBtnTitle}
          aria-label={s.customizeBtnTitle}
          onClick={() => launcherActions.openButtonCustomizer(id)}
        >
          <Pencil size={18} />
        </button>
        <button
          type="button"
          className="ui-icon-btn"
          title={s.moveLeft}
          aria-label={s.moveLeft}
          disabled={index === 0}
          onClick={() => launcherActions.moveDockButton(id, 'left')}
        >
          <ChevronUp size={18} />
        </button>
        <button
          type="button"
          className="ui-icon-btn"
          title={s.moveRight}
          aria-label={s.moveRight}
          disabled={index === dockConfig.buttonOrder.length - 1}
          onClick={() => launcherActions.moveDockButton(id, 'right')}
        >
          <ChevronDown size={18} />
        </button>
        {PROTECTED_DOCK_BUTTONS.includes(id) ? (
          <span className="dock-order-lock" title={s.protectedButton}>
            <Lock size={18} />
          </span>
        ) : (
          <button
            type="button"
            className="ui-icon-btn"
            title={visibilityTitle}
            aria-label={visibilityTitle}
            onClick={() => launcherActions.toggleDockButton(id)}
          >
            {isVisible ? <Eye size={18} /> : <EyeOff size={18} />}
          </button>
        )}
      </div>
    </li>
  );
};

const moveItem = (order: DockButtonId[], from: number, to: number): DockButtonId[] => {
  const next = [...order];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
};

const DockButtonOrder: React.FC<SettingsDockSectionProps> = ({ dockConfig, accentColor, t }) => {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [targetIndex, setTargetIndex] = useState<number | null>(null);
  // Los eventos de arrastre llegan antes de que React vuelva a pintar el estado.
  const sourceRef = useRef<number | null>(null);

  const endDrag = () => {
    sourceRef.current = null;
    setDraggedIndex(null);
    setTargetIndex(null);
  };

  const dropAt = (index: number) => {
    const from = sourceRef.current;
    if (from !== null && from !== index) {
      launcherActions.reorderDockButtons(moveItem(dockConfig.buttonOrder, from, index));
    }
    endDrag();
  };

  const allowDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const getDragHandlers = (index: number): React.HTMLAttributes<HTMLLIElement> => ({
    onDragStart: (e) => {
      if ((e.target as HTMLElement).closest('button, input')) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.setData('text/plain', String(index));
      e.dataTransfer.effectAllowed = 'move';
      sourceRef.current = index;
      setDraggedIndex(index);
    },
    onDragOver: (e) => {
      allowDrop(e);
      setTargetIndex(index);
    },
    onDragLeave: () => setTargetIndex((current) => (current === index ? null : current)),
    onDrop: (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropAt(index);
    },
    onDragEnd: endDrag,
  });

  const getDragState = (index: number): string => {
    if (index === draggedIndex) return 'is-dragging';
    return index === targetIndex ? 'is-target' : '';
  };

  return (
    <SettingsBlock title={t.settings.buttonsOrgTitle} description={t.settings.buttonsOrgDesc}>
      <ul
        className="ui-row-list"
        aria-label={t.settings.buttonsOrgTitle}
        onDragOver={allowDrop}
        onDrop={(e) => {
          e.preventDefault();
          dropAt(dockConfig.buttonOrder.length - 1);
        }}
      >
        {dockConfig.buttonOrder.map((id, index) => (
          <DockButtonRow
            key={id}
            id={id}
            index={index}
            dockConfig={dockConfig}
            accentColor={accentColor}
            dragState={getDragState(index)}
            dragHandlers={getDragHandlers(index)}
            t={t}
          />
        ))}
      </ul>
    </SettingsBlock>
  );
};

export const SettingsDockSection: React.FC<SettingsDockSectionProps> = (props) => (
  <>
    <DockOptions {...props} />
    <DockButtonOrder {...props} />
  </>
);
