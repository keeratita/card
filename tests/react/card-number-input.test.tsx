import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CardNumberInput } from '../../src/react/components/card-number-input';
import { CardFormTextContext } from '../../src/react/text-context';
import { CARD_FORM_TEXT_EN } from '../../src/lang/en';

describe('CardNumberInput', () => {
  const mockOnChange = vi.fn();
  const mockOnBlur = vi.fn();

  const defaultProps = {
    value: '',
    error: null,
    onChange: mockOnChange,
    onBlur: mockOnBlur,
  };

  it('should render with default props', () => {
    const { container } = render(<CardNumberInput {...defaultProps} />);
    
    expect(screen.getByLabelText(/card number/i)).toBeDefined();
    expect(container.querySelector('.ios-input-row')).toBeDefined();
  });

  it('emits the validation icon before the error span (icon + tooltip pattern)', () => {
    const { container } = render(<CardNumberInput {...defaultProps} error="Invalid" />);

    const row = container.querySelector('.ios-input-row')!;
    const icon = row.querySelector('.field-error-icon')!;
    const span = row.querySelector('.field-error')!;
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    // The icon precedes the span: the CSS hover trigger is a general
    // sibling selector.
    expect(
      icon.compareDocumentPosition(span) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('should read the label and placeholder from an overridden text context', () => {
    render(
      <CardFormTextContext.Provider
        value={{
          ...CARD_FORM_TEXT_EN,
          cardNumber: 'Kartennummer',
          cardNumberPlaceholder: '4444 4444 4444 4444',
        }}
      >
        <CardNumberInput {...defaultProps} />
      </CardFormTextContext.Provider>,
    );

    expect(screen.getByLabelText('Kartennummer')).toBeDefined();
    const input = screen.getByLabelText('Kartennummer') as HTMLInputElement;
    expect(input.placeholder).toBe('4444 4444 4444 4444');
  });

  it('should display the input value', () => {
    render(<CardNumberInput {...defaultProps} value="4242 4242 4242 4242" />);
    
    const input = screen.getByLabelText(/card number/i) as HTMLInputElement;
    expect(input.value).toBe('4242 4242 4242 4242');
  });

  it('should show placeholder when no value', () => {
    render(<CardNumberInput {...defaultProps} />);
    
    const input = screen.getByLabelText(/card number/i) as HTMLInputElement;
    expect(input.placeholder).toBe('•••• •••• •••• ••••');
  });

  it('should call onChange when input changes', () => {
    render(<CardNumberInput {...defaultProps} />);
    
    const input = screen.getByLabelText(/card number/i);
    fireEvent.change(input, { target: { value: '4242' } });
    
    expect(mockOnChange).toHaveBeenCalled();
  });

  it('should call onBlur when input blurs', () => {
    render(<CardNumberInput {...defaultProps} />);
    
    const input = screen.getByLabelText(/card number/i);
    fireEvent.blur(input);
    
    expect(mockOnBlur).toHaveBeenCalled();
  });

  it('should show invalid state when error is provided', () => {
    const { container } = render(
      <CardNumberInput {...defaultProps} error="Invalid card number" />
    );
    
    const iosRow = container.querySelector('.ios-input-row');
    expect(iosRow?.classList.contains('invalid')).toBe(true);
  });

  it('should not show invalid state when no error', () => {
    const { container } = render(<CardNumberInput {...defaultProps} error={null} />);
    
    const iosRow = container.querySelector('.ios-input-row');
    expect(iosRow?.classList.contains('invalid')).toBe(false);
  });

  it('should have correct input attributes', () => {
    render(<CardNumberInput {...defaultProps} />);
    
    const input = screen.getByLabelText(/card number/i) as HTMLInputElement;
    expect(input.type).toBe('text');
    expect(input.name).toBe('number');
    expect(input.autocomplete).toBe('cc-number');
    expect(input.inputMode).toBe('numeric');
    expect(input.required).toBe(true);
    // 23 = 19 digits + 4 spaces, so 19-digit cards aren't truncated by maxLength
    expect(input.maxLength).toBe(23);
  });

  it('should accept custom label', () => {
    render(<CardNumberInput {...defaultProps} label="Payment Card" />);
    
    expect(screen.getByText('Payment Card')).toBeDefined();
  });

  it('should accept custom placeholder', () => {
    render(<CardNumberInput {...defaultProps} placeholder="Enter card" />);
    
    const input = screen.getByLabelText(/card number/i) as HTMLInputElement;
    expect(input.placeholder).toBe('Enter card');
  });

  it('should accept custom id', () => {
    render(<CardNumberInput {...defaultProps} id="custom-card-number" />);
    
    const input = document.getElementById('custom-card-number');
    expect(input).toBeDefined();
  });

  it('should accept custom className', () => {
    const { container } = render(
      <CardNumberInput {...defaultProps} className="custom-class" />
    );
    
    const iosRow = container.querySelector('.ios-input-row');
    expect(iosRow?.classList.contains('custom-class')).toBe(true);
  });

  it('should hide invalid border when showErrorBorder is false', () => {
    const { container } = render(
      <CardNumberInput {...defaultProps} error="Invalid" showErrorBorder={false} />
    );
    
    const iosRow = container.querySelector('.ios-input-row');
    expect(iosRow?.classList.contains('invalid')).toBe(false);
  });
});