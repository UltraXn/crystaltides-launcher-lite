import React from 'react';

interface SettingsBlockProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}

export const SettingsBlock: React.FC<SettingsBlockProps> = ({
  title,
  description,
  action,
  children,
}) => (
  <section className="settings-block">
    <div className="settings-block-head">
      <div>
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

export const SettingsField: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div className="ui-field">
    <span>{label}</span>
    <div className="settings-options">{children}</div>
  </div>
);

interface PillOption<T> {
  value: T;
  label: string;
  color?: string;
  fontFamily?: string;
}

interface PillGroupProps<T extends string> {
  value: string;
  options: Array<PillOption<T>>;
  onChange: (value: T) => void;
}

/** Elección única entre opciones que pueden ocupar varias líneas. */
export const PillGroup = <T extends string>({ value, options, onChange }: PillGroupProps<T>) =>
  options.map((option) => (
    <button
      key={option.value}
      type="button"
      className="ui-btn choice"
      aria-pressed={option.value === value}
      style={option.fontFamily ? { fontFamily: option.fontFamily } : undefined}
      onClick={() => onChange(option.value)}
    >
      {option.color && <span className="accent-dot" style={{ background: option.color }} />}
      {option.label}
    </button>
  ));
