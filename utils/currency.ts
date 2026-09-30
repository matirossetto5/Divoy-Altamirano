export type CurrencyCode = 'ARS' | 'USD';

export const CURRENCY_PREFIX: Record<CurrencyCode, string> = {
  ARS: '$',
  USD: 'US$',
};

export const onlyDigits = (value: string): string => value.replace(/\D/g, '');

const withThousandsSeparator = (digits: string): string => {
  const trimmed = digits.replace(/^0+(?=\d)/, '');
  return trimmed.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

// Formats a plain digit string (the amount's integer part, no separators) as a
// currency string with thousands separators, decimal comma and prefix, e.g.
// digits="1000000" + currency="ARS" -> "$ 1.000.000,00"
export const formatCurrencyInput = (digits: string, currency: CurrencyCode = 'ARS'): string => {
  if (!digits) return '';
  const prefix = CURRENCY_PREFIX[currency];
  return `${prefix} ${withThousandsSeparator(digits)},00`;
};

export const digitsToNumber = (digits: string): number => (digits ? parseInt(digits, 10) : 0);

export const numberToDigits = (value: number | undefined | null): string => {
  if (!value) return '';
  return Math.round(value).toString();
};
