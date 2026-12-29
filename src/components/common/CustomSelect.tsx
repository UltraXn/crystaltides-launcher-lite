import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from '../icons';

export interface SelectOption {
  value: string;
  label: string;
  group?: string;
  icon?: React.ReactNode;
  /** Aclaración atenuada junto al texto. */
  hint?: string;
}

export interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  style?: React.CSSProperties;
  className?: string;
  height?: number | string;
  /** Sin caja ni borde y con el ancho de su texto, para barras como la cabecera. */
  quiet?: boolean;
}

function getTriggerBorder(quiet: boolean, isOpen: boolean): string {
  if (quiet) return 'none';
  return `1px solid ${isOpen ? 'var(--accent-text)' : 'var(--hairline)'}`;
}

function getTriggerBox(quiet: boolean, disabled: boolean): React.CSSProperties {
  if (quiet) return {};
  return {
    padding: '0 12px',
    fontSize: '14px',
    color: disabled ? 'var(--text-muted)' : 'var(--text-primary)',
  };
}

function getChevronColor(disabled: boolean, isOpen: boolean): string {
  if (disabled) return 'var(--text-muted)';
  if (isOpen) return 'var(--accent-text)';
  return 'var(--text-secondary)';
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Seleccionar...',
  disabled = false,
  style,
  className = '',
  height = 40,
  quiet = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen]);

  // Close on Escape or Tab key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'Escape' || e.key === 'Tab') && isOpen) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value);

  // Group options if groups are present
  const groupedOptions = options.reduce<Record<string, SelectOption[]>>((acc, opt) => {
    const grp = opt.group ?? '__nogroup__';
    if (!acc[grp]) acc[grp] = [];
    acc[grp].push(opt);
    return acc;
  }, {});

  return (
    <div
      ref={containerRef}
      className={`custom-select-container ${className}`}
      style={{
        position: 'relative',
        userSelect: 'none',
        ...style,
      }}
    >
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        className={quiet ? 'select-quiet' : undefined}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (!disabled) setIsOpen(!isOpen);
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === 'Tab' && isOpen) {
            setIsOpen(false);
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen(!isOpen);
          }
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          height: typeof height === 'number' ? `${height}px` : height,
          background: quiet ? 'transparent' : 'var(--surface-card)',
          border: getTriggerBorder(quiet, isOpen),
          borderRadius: '8px',
          fontFamily: 'var(--app-font-family)',
          cursor: disabled ? 'not-allowed' : 'pointer',
          textAlign: 'left',
          ...getTriggerBox(quiet, disabled),
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: (quiet && '6px') || (selectedOption?.icon ? '10px' : '8px'),
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            paddingRight: quiet ? undefined : '6px',
            minWidth: 0,
          }}
        >
          {selectedOption?.icon && (
            <span style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
              {selectedOption.icon}
            </span>
          )}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.hint && <span className="select-hint">{selectedOption.hint}</span>}
        </div>
        <ChevronDown
          size={18}
          style={{
            color: quiet && !isOpen ? undefined : getChevronColor(disabled, isOpen),
            transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), color 0.15s ease',
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            flexShrink: 0,
          }}
        />
      </button>

      {/* Dropdown Menu (Linear / Raycast Context Menu Style) */}
      {isOpen && (
        <div
          className="custom-select-dropdown"
          style={{
            position: 'absolute',
            top: 'calc(100% + 5px)',
            left: 0,
            right: quiet ? undefined : 0,
            minWidth: quiet ? '160px' : undefined,
            zIndex: 999,
            background: 'var(--surface-raised)',
            border: '1px solid var(--hairline-strong)',
            borderRadius: '10px',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
            maxHeight: '230px',
            overflowY: 'auto',
            overflowX: 'hidden',
            scrollbarGutter: 'stable',
            padding: '5px',
            animation: 'customSelectPop 0.14s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {Object.entries(groupedOptions).map(([groupName, groupOpts]) => (
            <div key={groupName}>
              {groupName !== '__nogroup__' && (
                <div
                  style={{
                    padding: '6px 10px 4px 10px',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    fontFamily: 'var(--app-font-family)',
                  }}
                >
                  {groupName}
                </div>
              )}
              {groupOpts.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    type="button"
                    key={opt.value}
                    aria-pressed={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setIsOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                      border: 'none',
                      outline: 'none',
                      boxSizing: 'border-box',
                      padding: '7px 10px',
                      margin: '2px 0',
                      borderRadius: '6px',
                      fontSize: '14px',
                      fontFamily: 'var(--app-font-family)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      background: 'transparent',
                      color: 'var(--text-primary)',
                      fontWeight: isSelected ? 500 : 400,
                      transition:
                        'background-color 0.12s cubic-bezier(0.16, 1, 0.3, 1), color 0.12s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--hairline)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        paddingRight: '8px',
                        minWidth: 0,
                      }}
                    >
                      {opt.icon && (
                        <span
                          style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}
                        >
                          {opt.icon}
                        </span>
                      )}
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          fontSize: '14px',
                        }}
                      >
                        {opt.label}
                      </span>
                      {opt.hint && <span className="select-hint">{opt.hint}</span>}
                    </div>
                    {isSelected && (
                      <Check size={13} strokeWidth={2.5} color="var(--accent-text)" style={{ flexShrink: 0 }} />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
