import React, { useEffect, useRef } from 'react';
import { CurrencyCode, formatCurrencyInput, onlyDigits } from '../utils/currency';

interface CurrencyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  /** Integer digits of the amount (no separators). */
  digits: string;
  currency: CurrencyCode;
  onDigitsChange: (digits: string) => void;
}

const SUFFIX_LENGTH = 3; // ",00"

// Extracts the integer digits from the raw input value. The displayed value
// always ends in a fixed ",00" suffix; if the user manages to type inside or
// after that suffix, the extra digits are appended to the integer part instead
// of being lost.
const parseRaw = (raw: string): string => {
  const commaIndex = raw.lastIndexOf(',');
  if (commaIndex < 0) return onlyDigits(raw);
  const integerDigits = onlyDigits(raw.slice(0, commaIndex));
  let decimalDigits = onlyDigits(raw.slice(commaIndex + 1));
  if (decimalDigits.length <= 2) return integerDigits;
  // Drop the two fixed zeros; whatever remains was typed by the user.
  for (let i = 0; i < 2; i++) decimalDigits = decimalDigits.replace('0', '');
  return integerDigits + decimalDigits;
};

const CurrencyInput: React.FC<CurrencyInputProps> = ({ digits, currency, onDigitsChange, onFocus, onClick, onKeyUp, ...rest }) => {
  const ref = useRef<HTMLInputElement>(null);

  // Keep the caret before the fixed ",00" suffix and after the currency prefix.
  const placeCaret = () => {
    const el = ref.current;
    if (!el || document.activeElement !== el || !el.value) return;
    if (el.selectionStart !== el.selectionEnd) return; // respect user selections
    const max = Math.max(0, el.value.length - SUFFIX_LENGTH);
    const min = el.value.indexOf(' ') + 1;
    const pos = Math.min(Math.max(el.selectionStart ?? max, min), max);
    if (pos !== el.selectionStart) el.setSelectionRange(pos, pos);
  };

  useEffect(() => {
    const el = ref.current;
    if (el && document.activeElement === el && el.value) {
      const pos = Math.max(0, el.value.length - SUFFIX_LENGTH);
      el.setSelectionRange(pos, pos);
    }
  }, [digits, currency]);

  return (
    <input
      {...rest}
      ref={ref}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={formatCurrencyInput(digits, currency)}
      onChange={e => onDigitsChange(parseRaw(e.target.value))}
      onFocus={e => { onFocus?.(e); requestAnimationFrame(placeCaret); }}
      onClick={e => { onClick?.(e); placeCaret(); }}
      onKeyUp={e => { onKeyUp?.(e); placeCaret(); }}
    />
  );
};

export default CurrencyInput;
