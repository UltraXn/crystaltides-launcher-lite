import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InstanceModsView } from '../instances/InstanceContentViews';
import { getTranslation } from '../../../i18n';

describe('InstanceModsView', () => {
  it('muestra el icono del mod, también desactivado, y el cubo si no trae ninguno', () => {
    const mod = { size_bytes: 1024, enabled: true, official: false };
    render(
      <InstanceModsView
        mods={[
          { ...mod, filename: 'jei.jar' },
          { ...mod, filename: 'xaero.jar.disabled', enabled: false },
          { ...mod, filename: 'sin-icono.jar' },
        ]}
        icons={{ 'jei.jar': 'data:image/png;base64,AA', 'xaero.jar': 'data:image/png;base64,BB' }}
        instanceName="Prueba"
        loading={false}
        onOpenFolder={() => {}}
        onToggle={() => {}}
        onDelete={() => {}}
        t={getTranslation('es')}
      />,
    );
    const rows = screen.getAllByRole('listitem');
    const icon = (row: HTMLElement) => row.querySelector('.ui-row-thumb img')?.getAttribute('src');
    expect(rows.map(icon)).toEqual([
      'data:image/png;base64,AA',
      'data:image/png;base64,BB',
      undefined,
    ]);
    expect(rows[2].querySelector('.ui-row-thumb svg')).not.toBeNull();
  });
});
