import React, { useEffect, useState } from 'react';
import { useT } from '../../store/launcherStore';
import { parseHex } from '../../config/accent';

const normalizeHex = (value: string): string => `#${value.trim().replace(/^#/, '').toLowerCase()}`;

interface HexFieldProps {
  color: string;
  onChange: (hex: string) => void;
}

/** Muestra de color con su código; solo avisa cuando el código está completo. */
export const HexField: React.FC<HexFieldProps> = ({ color, onChange }) => {
  const t = useT();
  const [draft, setDraft] = useState(color.toUpperCase());

  useEffect(() => setDraft(color.toUpperCase()), [color]);

  const handleChange = (value: string) => {
    setDraft(value);
    if (parseHex(value)) onChange(normalizeHex(value));
  };

  return (
    <span className="accent-hex">
      <span className="accent-dot" style={{ background: color }} />
      <input
        type="text"
        aria-label={t.ui.hexCode}
        value={draft}
        maxLength={7}
        spellCheck={false}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={() => setDraft(color.toUpperCase())}
      />
    </span>
  );
};
