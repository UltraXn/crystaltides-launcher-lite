import React, { useState } from 'react';
import { useT } from '../../store/launcherStore';
import { Check, Copy } from '../icons';
import { getStepProgress, type SetupStep } from './setup';

interface SetupRunningProps {
  steps: readonly SetupStep[];
  current: SetupStep;
  /** Qué se está haciendo ahora mismo. */
  action: string;
}

export const SetupRunning: React.FC<SetupRunningProps> = ({ steps, current, action }) => {
  const t = useT();
  const currentIndex = steps.indexOf(current);
  return (
    <>
      <div className="setup-now" role="status">
        <span>{action}</span>
        <span className="is-success">
          {t.ui.percent.replace('{n}', String(Math.round(getStepProgress(steps, current) * 100)))}
        </span>
      </div>
      <ol className="setup-steps">
        {steps.map((step, index) => (
          <li
            key={step}
            className={index < currentIndex ? 'is-done' : undefined}
            aria-current={index === currentIndex ? 'step' : undefined}
          >
            <span className="setup-mark">{index < currentIndex && <Check size={16} />}</span>
            {t.setup.steps[step]}
          </li>
        ))}
      </ol>
    </>
  );
};

interface SetupFailedProps {
  message: string;
  /** Error técnico tal cual, para poder copiarlo. */
  detail: string;
  /** Botones con lo que se puede hacer. */
  children: React.ReactNode;
}

export const SetupFailed: React.FC<SetupFailedProps> = ({ message, detail, children }) => {
  const t = useT();
  const [copied, setCopied] = useState(false);

  const copyDetail = async () => {
    try {
      await navigator.clipboard.writeText(detail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.warn('No se pudo copiar el detalle:', error);
    }
  };

  const copyLabel = copied ? t.ui.copied : t.ui.copyDetails;
  return (
    <>
      <div className="setup-problem">
        <p role="alert">{message}</p>
        <div className="setup-detail">
          <code>{detail}</code>
          <button
            type="button"
            className="ui-icon-btn"
            onClick={copyDetail}
            title={copyLabel}
            aria-label={copyLabel}
          >
            {copied ? <Check size={18} /> : <Copy size={18} />}
          </button>
        </div>
      </div>
      <div className="setup-actions">{children}</div>
    </>
  );
};
