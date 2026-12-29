import React, { useId, useRef, useState } from 'react';
import { Upload } from '../../icons';
import { useLauncherStore, type LauncherState, type useT } from '../../../store/launcherStore';
import {
  ACCEPTED_IMAGE_TYPES,
  BLOCK_ICONS,
  LOADER_ICONS,
  createIconFromFile,
  getLoaderIcon,
  isCustomIcon,
  type InstanceIcon,
} from '../../../utils/instanceIcon';
import { InstanceIconArt } from '../../common/InstanceIconArt';
import { getLoaderImageSrc } from '../../common/LoaderIcons';

type T = ReturnType<typeof useT>;

const getIconName = (icon: InstanceIcon, t: T): string => {
  if (isCustomIcon(icon)) return t.instances.iconCustom;
  const loader = getLoaderIcon(icon);
  if (loader) return getLoaderImageSrc(loader).alt;
  return t.instances.blockNames[icon as keyof typeof t.instances.blockNames];
};

interface InstanceIconPickerProps {
  value: InstanceIcon;
  onChange: (icon: InstanceIcon) => void;
  t: T;
}

export const InstanceIconPicker: React.FC<InstanceIconPickerProps> = ({ value, onChange, t }) => {
  const labelId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploaded, setUploaded] = useState<InstanceIcon[]>([]);
  const [failed, setFailed] = useState(false);
  const instances = useLauncherStore((s: LauncherState) => s.instances);
  const customIcons = [
    ...new Set([...uploaded, value, ...instances.map((inst) => inst.icon)].filter(isCustomIcon)),
  ];

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const icon = await createIconFromFile(file);
      setFailed(false);
      setUploaded((prev) => [icon, ...prev]);
      onChange(icon);
    } catch {
      setFailed(true);
    }
  };

  const renderTile = (icon: InstanceIcon, size: number) => (
    <button
      key={icon}
      type="button"
      className="icon-tile"
      aria-pressed={icon === value}
      aria-label={getIconName(icon, t)}
      title={getIconName(icon, t)}
      onClick={() => onChange(icon)}
    >
      <InstanceIconArt icon={icon} size={size} />
    </button>
  );

  return (
    <fieldset
      className="ui-field"
      style={{ border: 0, padding: 0, margin: 0 }}
      aria-labelledby={labelId}
    >
      <div className="ui-field-head">
        <span id={labelId}>{t.instances.formIconLabel}</span>
        <strong>{getIconName(value, t)}</strong>
      </div>
      <div className="icon-groups">
        <div>
          <span className="icon-group-title">{t.instances.iconBlocks}</span>
          <div className="icon-tiles">{BLOCK_ICONS.map((icon) => renderTile(icon, 48))}</div>
        </div>
        <div>
          <span className="icon-group-title">{t.instances.iconLoaders}</span>
          <div className="icon-tiles">
            {LOADER_ICONS.map((loader) => renderTile(`loader:${loader}`, 40))}
          </div>
        </div>
        <div>
          <span className="icon-group-title">{t.instances.iconImages}</span>
          <div className="icon-tiles">
            {customIcons.map((icon) => renderTile(icon, 52))}
            <button
              type="button"
              className="icon-tile icon-tile-upload"
              aria-label={t.instances.iconUpload}
              onClick={() => fileInput.current?.click()}
            >
              <Upload size={18} aria-hidden="true" />
            </button>
            <div className="icon-upload-text">
              <span>{t.instances.iconUpload}</span>
              <span className={failed ? 'is-error' : ''} role={failed ? 'alert' : undefined}>
                {failed ? t.instances.iconUploadError : t.instances.iconUploadHint}
              </span>
            </div>
          </div>
          <input
            ref={fileInput}
            type="file"
            hidden
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </fieldset>
  );
};
