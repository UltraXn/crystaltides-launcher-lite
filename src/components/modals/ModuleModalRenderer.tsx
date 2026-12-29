import React, { useEffect } from 'react';
import { X } from '../icons';
import { useModuleStore, getModuleContext } from '../../modules';
import { useLauncherStore, LauncherState, useT } from '../../store/launcherStore';

export const ModuleModalRenderer: React.FC = () => {
  const t = useT();
  const activeModalModuleId = useModuleStore((s) => s.activeModalModuleId);
  const modules = useModuleStore((s) => s.modules);
  const closeModal = useModuleStore((s) => s.closeModal);
  const isEditingHud = useLauncherStore((s: LauncherState) => s.isEditingHud);
  const instances = useLauncherStore((s: LauncherState) => s.instances);
  const activeInstanceId = useLauncherStore((s: LauncherState) => s.activeInstanceId);
  const accounts = useLauncherStore((s: LauncherState) => s.accounts);
  const activeAccountId = useLauncherStore((s: LauncherState) => s.activeAccountId);
  const serverStatus = useLauncherStore((s: LauncherState) => s.serverStatus);
  const accentColor = useLauncherStore((s: LauncherState) => s.accentColor);

  const ctx = React.useMemo(() => {
    if (!activeModalModuleId) return null;
    const baseCtx = getModuleContext(activeModalModuleId);
    const activeInstance = instances.find((i) => i.id === activeInstanceId);
    const activeAccount = accounts.find((a) => a.id === activeAccountId);
    return {
      ...baseCtx,
      activeInstance,
      activeAccount,
      serverStatus,
      accentColor,
    };
  }, [
    activeModalModuleId,
    instances,
    activeInstanceId,
    accounts,
    activeAccountId,
    serverStatus,
    accentColor,
  ]);

  useEffect(() => {
    if (!activeModalModuleId) return;
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [activeModalModuleId, closeModal]);

  if (isEditingHud || !activeModalModuleId || !ctx) return null;

  const modalSlot = modules.find((m) => m.id === activeModalModuleId)?.slots.modal;
  if (!modalSlot) return null;

  const ModalComponent = modalSlot.component;

  return (
    <div className="papyrus-modal-overlay">
      <button
        type="button"
        aria-label={t.ui.closeModal}
        tabIndex={-1}
        className="ui-scrim-close"
        onClick={closeModal}
      />
      <dialog
        open
        className="papyrus-about-card"
        aria-labelledby="module-modal-title"
        style={{ width: modalSlot.width ?? '480px' }}
      >
        <div className="dialog-header">
          <h2 id="module-modal-title">{modalSlot.title}</h2>
          <button
            type="button"
            onClick={closeModal}
            className="ui-icon-btn"
            title={t.settings.close}
            aria-label={t.settings.close}
          >
            <X size={18} />
          </button>
        </div>

        <ModalComponent ctx={ctx} onClose={closeModal} />
      </dialog>
    </div>
  );
};
