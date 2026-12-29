import React, { useRef, useState } from 'react';
import { X } from './icons';
import {
  useLauncherStore,
  type LauncherState,
  type DockButtonId,
  useT,
} from '../store/launcherStore';
import { useModuleStore } from '../modules';
import { resolveButtonDisplayName } from '../utils/homeDockUtils';
import {
  resetButtonCustomization,
  saveUploadedButtonMedia,
  saveUploadedIcon,
  useMediaStatus,
} from './inspector/buttonMedia';
import {
  DockButtonInspectorBgTab,
  DockButtonInspectorIconTab,
  DockButtonInspectorFxTab,
  DockButtonInspectorShapeTab,
} from './inspector/DockButtonInspectorTabs';
import { Segmented } from './common/Segmented';

export type InspectorTab = 'bg' | 'icon' | 'fx' | 'shape';

interface DockButtonInspectorProps {
  buttonId: DockButtonId;
  initialTab?: InspectorTab;
  placement?: React.CSSProperties;
  onClose: () => void;
}

export const DockButtonInspector: React.FC<DockButtonInspectorProps> = ({
  buttonId,
  initialTab = 'bg',
  placement,
  onClose,
}) => {
  const t = useT();
  const [activeTab, setActiveTab] = useState<InspectorTab>(initialTab);
  const { status, run } = useMediaStatus();
  const bgFileInputRef = useRef<HTMLInputElement>(null);
  const iconFileInputRef = useRef<HTMLInputElement>(null);
  const dockConfig = useLauncherStore((s: LauncherState) => s.dockConfig);
  const modules = useModuleStore((s) => s.modules);
  const customization = dockConfig.buttonCustomizations?.[buttonId] ?? {};

  const tabs: Array<{ id: InspectorTab; label: string }> = [
    { id: 'bg', label: t.ui.background },
    { id: 'icon', label: t.ui.icon },
    { id: 'fx', label: t.ui.effects },
    { id: 'shape', label: t.ui.shape },
  ];

  const handleFile =
    (save: (id: DockButtonId, file: File) => Promise<void>) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file) void run(() => save(buttonId, file), t.ui.saved);
    };

  const handleReset = () => void resetButtonCustomization(buttonId);

  return (
    <dialog
      open
      className="hud-panel"
      data-inspector="true"
      aria-label={t.ui.buttonInspector}
      style={{ ...placement, margin: 0, overflow: 'hidden' }}
    >
      <input
        ref={bgFileInputRef}
        type="file"
        accept="image/*,video/*,.gif,.mp4,.webm"
        aria-label={t.ui.uploadBackground}
        hidden
        onChange={handleFile(saveUploadedButtonMedia)}
      />
      <input
        ref={iconFileInputRef}
        type="file"
        accept="image/*,.svg,.png,.webp,.gif"
        aria-label={t.ui.uploadIcon}
        hidden
        onChange={handleFile(saveUploadedIcon)}
      />

      <div className="hud-panel-head">
        <span className="hud-panel-title">{resolveButtonDisplayName(buttonId, modules, t.dock)}</span>
        <output className={`hud-panel-status ${status?.isError ? 'is-error' : ''}`}>
          {status?.text}
        </output>
        <Segmented>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </Segmented>
        <button
          type="button"
          className="ui-icon-btn"
          onClick={onClose}
          title={t.ui.closeInspector}
          aria-label={t.ui.closeInspector}
        >
          <X size={18} />
        </button>
      </div>

      <div
        className="hud-panel-body hud-custom-scrollbar"
        style={{ overscrollBehavior: 'contain' }}
      >
        {activeTab === 'bg' && (
          <DockButtonInspectorBgTab
            buttonId={buttonId}
            customization={customization}
            dockConfig={dockConfig}
            onUpload={() => bgFileInputRef.current?.click()}
            onReset={handleReset}
            runTask={run}
          />
        )}
        {activeTab === 'icon' && (
          <DockButtonInspectorIconTab
            buttonId={buttonId}
            customization={customization}
            showLabels={dockConfig.showLabels}
            onUpload={() => iconFileInputRef.current?.click()}
            onReset={handleReset}
          />
        )}
        {activeTab === 'fx' && (
          <DockButtonInspectorFxTab
            buttonId={buttonId}
            customization={customization}
            onReset={handleReset}
          />
        )}
        {activeTab === 'shape' && (
          <DockButtonInspectorShapeTab
            buttonId={buttonId}
            dockConfig={dockConfig}
            customization={customization}
          />
        )}
      </div>
    </dialog>
  );
};
