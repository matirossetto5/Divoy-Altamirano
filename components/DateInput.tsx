import React, { useEffect, useRef, useState } from 'react';
import { formatDate, maskArDate, parseArDate } from '../utils/date';

interface DateInputProps {
  /** Fecha en formato 'AAAA-MM-DD' (o '' si está vacía). */
  value: string;
  onChange: (iso: string) => void;
  required?: boolean;
  className?: string;
  placeholder?: string;
}

// Campo de fecha que siempre se ve como DD/MM/AAAA, sin importar el idioma
// del navegador. Se puede tipear o elegir del calendario.
const DateInput: React.FC<DateInputProps> = ({ value, onChange, required, className = '', placeholder = 'DD/MM/AAAA' }) => {
  const [text, setText] = useState(formatDate(value));
  const pickerRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLInputElement>(null);

  // Sincronizar cuando el valor cambia desde afuera.
  useEffect(() => {
    if (parseArDate(text) !== value) setText(formatDate(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const handleText = (raw: string) => {
    const masked = maskArDate(raw);
    setText(masked);
    if (!masked) {
      onChange('');
      textRef.current?.setCustomValidity('');
      return;
    }
    const iso = parseArDate(masked);
    textRef.current?.setCustomValidity(iso || masked.length < 10 ? '' : 'Fecha inválida');
    if (iso) onChange(iso);
  };

  const openPicker = () => {
    const el = pickerRef.current;
    if (!el) return;
    try {
      (el as any).showPicker ? (el as any).showPicker() : el.click();
    } catch {
      el.click();
    }
  };

  return (
    <div className={`relative flex items-center ${className}`}>
      <input
        ref={textRef}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={placeholder}
        required={required}
        pattern="\d{2}/\d{2}/\d{4}"
        title="Formato DD/MM/AAAA"
        className="bg-transparent outline-none w-full min-w-0 pr-7"
        value={text}
        onChange={e => handleText(e.target.value)}
        onBlur={() => { if (!parseArDate(text) && text.length < 10) setText(formatDate(value)); }}
      />
      <button
        type="button"
        onClick={openPicker}
        className="absolute right-0 text-slate-400 hover:text-slate-600 px-1"
        title="Elegir en calendario"
        tabIndex={-1}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
      </button>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        className="absolute right-0 bottom-0 w-0 h-0 opacity-0 pointer-events-none"
        value={value}
        onChange={e => { onChange(e.target.value); setText(formatDate(e.target.value)); textRef.current?.setCustomValidity(''); }}
      />
    </div>
  );
};

export default DateInput;
