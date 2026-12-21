// Fechas: internamente se guardan como 'AAAA-MM-DD' (ISO); en pantalla se
// muestran en formato argentino 'DD/MM/AAAA'.

const pad = (n: number) => String(n).padStart(2, '0');

/** Fecha de hoy en hora local, como 'AAAA-MM-DD'. */
export const todayIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** 'AAAA-MM-DD' (o ISO completo) -> 'DD/MM/AAAA'. */
export const formatDate = (iso?: string | null): string => {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
};

/** 'DD/MM/AAAA' -> 'AAAA-MM-DD', o '' si no es una fecha válida. */
export const parseArDate = (text: string): string => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return '';
  const day = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  const year = parseInt(m[3], 10);
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return '';
  return `${m[3]}-${m[2]}-${m[1]}`;
};

/** Aplica la máscara DD/MM/AAAA a lo que se va tipeando. */
export const maskArDate = (raw: string): string => {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};
