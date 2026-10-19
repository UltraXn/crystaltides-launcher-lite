import { describe, it, expect, vi } from 'vitest';
import '@testing-library/jest-dom';
import { render, screen, fireEvent } from '@testing-library/react';
import { CustomColorPicker } from '../CustomColorPicker';

describe('CustomColorPicker', () => {
  it('renders trigger with preview color and label', () => {
    render(<CustomColorPicker value="#ff0000" onChange={vi.fn()} label="Color de acento" />);

    expect(screen.getByText('Color de acento')).toBeInTheDocument();
    const trigger = screen.getByRole('button');
    expect(trigger).toBeInTheDocument();
  });

  it('opens and closes dropdown on trigger click', () => {
    render(<CustomColorPicker value="#16A085" onChange={vi.fn()} label="Borde" />);

    const trigger = screen.getByRole('button');
    expect(screen.queryByPlaceholderText('HEX')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByPlaceholderText('HEX')).toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.queryByPlaceholderText('HEX')).not.toBeInTheDocument();
  });

  it('selects swatch and calls onChange', () => {
    const handleChange = vi.fn();
    render(<CustomColorPicker value="#16A085" onChange={handleChange} />);

    fireEvent.click(screen.getByRole('button'));
    const swatches = screen.getAllByRole('button');
    // First button is the trigger, next buttons are swatches
    const swatch = swatches[1];
    fireEvent.click(swatch);

    expect(handleChange).toHaveBeenCalled();
  });

  it('updates color when typing a valid 6-char hex', () => {
    const handleChange = vi.fn();
    render(<CustomColorPicker value="#16A085" onChange={handleChange} />);

    fireEvent.click(screen.getByRole('button'));
    const hexInput = screen.getByPlaceholderText('HEX');

    fireEvent.change(hexInput, { target: { value: '#3B82F6' } });
    expect(handleChange).toHaveBeenCalledWith('#3b82f6');
  });

  it('does not trigger onChange when typing incomplete hex', () => {
    const handleChange = vi.fn();
    render(<CustomColorPicker value="#16A085" onChange={handleChange} />);

    fireEvent.click(screen.getByRole('button'));
    const hexInput = screen.getByPlaceholderText('HEX');

    fireEvent.change(hexInput, { target: { value: '#3B' } });
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('closes dropdown when clicking outside', () => {
    render(
      <div>
        <div data-testid="outside">Outside area</div>
        <CustomColorPicker value="#16A085" onChange={vi.fn()} />
      </div>,
    );

    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByPlaceholderText('HEX')).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByTestId('outside'));
    expect(screen.queryByPlaceholderText('HEX')).not.toBeInTheDocument();
  });

  it('does not open dropdown when disabled', () => {
    render(<CustomColorPicker value="#16A085" onChange={vi.fn()} disabled />);

    const trigger = screen.getByRole('button');
    fireEvent.click(trigger);
    expect(screen.queryByPlaceholderText('HEX')).not.toBeInTheDocument();
  });
});
