import { describe, it, expect, vi } from 'vitest';
import '@testing-library/jest-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CustomColorPicker } from '../CustomColorPicker';

describe('CustomColorPicker', () => {
  it('renders trigger with preview color and label', () => {
    render(<CustomColorPicker color="#ff0000" onChange={vi.fn()} label="Color de acento" />);

    expect(screen.getByText(/Color de acento/)).toBeInTheDocument();
    const trigger = screen.getByRole('button');
    expect(trigger).toBeInTheDocument();
  });

  it('opens and closes dropdown on trigger click', () => {
    render(<CustomColorPicker color="#16A085" onChange={vi.fn()} label="Borde" />);

    const trigger = screen.getByRole('button');
    expect(screen.queryByLabelText('Código hexadecimal de color')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByLabelText('Código hexadecimal de color')).toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.queryByLabelText('Código hexadecimal de color')).not.toBeInTheDocument();
  });

  it('selects swatch and calls onChange', () => {
    const handleChange = vi.fn();
    render(<CustomColorPicker color="#16A085" onChange={handleChange} />);

    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByRole('button', { name: 'Seleccionar color #38bdf8' }));
    expect(handleChange).toHaveBeenCalledWith('#38bdf8');
  });

  it('updates color when typing a valid 6-char hex', () => {
    const handleChange = vi.fn();
    render(<CustomColorPicker color="#16A085" onChange={handleChange} />);

    fireEvent.click(screen.getByRole('button'));
    const hexInput = screen.getByLabelText('Código hexadecimal de color');

    fireEvent.change(hexInput, { target: { value: '#3B82F6' } });
    expect(handleChange).toHaveBeenCalledWith('#3b82f6');
  });

  it('does not trigger onChange when typing incomplete hex', () => {
    const handleChange = vi.fn();
    render(<CustomColorPicker color="#16A085" onChange={handleChange} />);

    fireEvent.click(screen.getByRole('button'));
    const hexInput = screen.getByLabelText('Código hexadecimal de color');

    fireEvent.change(hexInput, { target: { value: '#3B' } });
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('closes dropdown when clicking outside', () => {
    render(
      <div>
        <div data-testid="outside">Outside area</div>
        <CustomColorPicker color="#16A085" onChange={vi.fn()} />
      </div>,
    );

    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByLabelText('Código hexadecimal de color')).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByTestId('outside'));
    expect(screen.queryByLabelText('Código hexadecimal de color')).not.toBeInTheDocument();
  });

  it('Escape cierra el selector sin llegar a la ventana de detrás', () => {
    const closeWindow = vi.fn();
    window.addEventListener('keydown', closeWindow);
    render(<CustomColorPicker color="#16A085" onChange={vi.fn()} />);
    const trigger = screen.getByRole('button');
    fireEvent.click(trigger);

    fireEvent.keyDown(screen.getByRole('application', { name: 'Selector de saturación y brillo' }), {
      key: 'Escape',
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(closeWindow).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger);
    window.removeEventListener('keydown', closeWindow);
  });

  it('mueve el tono con las flechas', () => {
    const handleChange = vi.fn();
    render(<CustomColorPicker color="#808080" onChange={handleChange} />);
    fireEvent.click(screen.getByRole('button'));
    fireEvent.keyDown(screen.getByRole('application', { name: 'Selector de saturación y brillo' }), {
      key: 'ArrowUp',
      shiftKey: true,
    });
    expect(handleChange).toHaveBeenCalledWith('#9a9a9a');
  });

  it('toma un color de la pantalla cuando el sistema lo permite', async () => {
    const handleChange = vi.fn();
    vi.stubGlobal(
      'EyeDropper',
      class {
        open = () => Promise.resolve({ sRGBHex: '#123456' });
      },
    );
    render(<CustomColorPicker color="#16A085" onChange={handleChange} />);
    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByRole('button', { name: 'Tomar un color de la pantalla' }));
    await waitFor(() => expect(handleChange).toHaveBeenCalledWith('#123456'));
    vi.unstubAllGlobals();
  });

  it('renders compact mode with title tooltip', () => {
    render(<CustomColorPicker color="#16A085" onChange={vi.fn()} variant="icon" label="CompactPicker" />);

    const trigger = screen.getByRole('button');
    expect(trigger).toHaveAttribute('title', 'CompactPicker (#16A085)');
  });
});
