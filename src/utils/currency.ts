import type { TransactionType } from '../types/finance';

/**
 * Membulatkan nominal uang hingga 2 digit desimal (sen) secara presisi.
 */
export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const rounded = Number(value.toFixed(2));
  return rounded === 0 ? 0 : rounded;
}

/**
 * Menghapus karakter non-angka (kecuali koma desimal pertama) dan mengembalikan angka Rupiah.
 * Mendukung format Indonesia seperti "1.500.000", "25.000,50", atau "25000,5".
 */
export function parseCurrencyInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) {
    return 0;
  }

  const commaIdx = trimmed.indexOf(',');
  if (commaIdx !== -1) {
    const intDigits = trimmed.slice(0, commaIdx).replace(/[^0-9]/g, '');
    const decDigits = trimmed
      .slice(commaIdx + 1)
      .replace(/[^0-9]/g, '')
      .slice(0, 2);
    const numStr = `${intDigits || '0'}.${decDigits || '0'}`;
    const parsed = Number.parseFloat(numStr);
    return Number.isFinite(parsed) ? roundCurrency(parsed) : 0;
  }

  const digitsOnly = trimmed.replace(/[^0-9]/g, '');
  if (digitsOnly.length === 0) {
    return 0;
  }
  const parsed = Number.parseInt(digitsOnly, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatIntegerWithDots(intPart: number): string {
  const safeInt = Math.trunc(Math.abs(intPart));
  return safeInt.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Memformat nilai input nominal secara live saat mengetik.
 * Menjaga koma desimal (maks 2 digit sen) jika pengguna mengetik ",".
 */
export function formatNumberWithDots(value: number | string): string {
  if (typeof value === 'number') {
    const abs = Math.abs(roundCurrency(value));
    if (abs === 0) {
      return '0';
    }
    const fixed = abs.toFixed(2);
    const [intStr, decStr] = fixed.split('.');
    const formattedInt = formatIntegerWithDots(Number(intStr));
    if (decStr && decStr !== '00') {
      return `${formattedInt},${decStr}`;
    }
    return formattedInt;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }

  const commaIdx = value.indexOf(',');
  if (commaIdx !== -1) {
    const intDigits = value.slice(0, commaIdx).replace(/[^0-9]/g, '');
    const decDigits = value
      .slice(commaIdx + 1)
      .replace(/[^0-9]/g, '')
      .slice(0, 2);
    const intVal = intDigits.length > 0 ? Number.parseInt(intDigits, 10) : 0;
    const formattedInt = formatIntegerWithDots(Number.isFinite(intVal) ? intVal : 0);
    return `${formattedInt},${decDigits}`;
  }

  const digitsOnly = value.replace(/[^0-9]/g, '');
  if (digitsOnly.length === 0) {
    return '';
  }
  const parsed = Number.parseInt(digitsOnly, 10);
  if (!Number.isFinite(parsed) || parsed === 0) {
    return '0';
  }
  return formatIntegerWithDots(parsed);
}

/**
 * Memisahkan nominal ke bagian ribuan bertitik dan 2 digit sen ("00").
 */
export function splitCurrencyAmount(amount: number): {
  intText: string;
  centText: string;
} {
  const absFixed = Math.abs(roundCurrency(amount)).toFixed(2);
  const [intStr, decStr] = absFixed.split('.');
  const intVal = Number.parseInt(intStr ?? '0', 10);
  return {
    intText: intVal === 0 ? '0' : formatIntegerWithDots(intVal),
    centText: decStr ?? '00',
  };
}

/**
 * Memformat input bagian bulat Rupiah dengan pemisah titik ribuan.
 */
export function formatIntegerCurrencyInput(raw: string): string {
  const digitsOnly = raw.replace(/[^0-9]/g, '');
  if (digitsOnly.length === 0) {
    return '';
  }
  const parsed = Number.parseInt(digitsOnly, 10);
  if (!Number.isFinite(parsed) || parsed === 0) {
    return '0';
  }
  return formatIntegerWithDots(parsed);
}

/**
 * Menggabungkan bagian ribuan dan bagian sen menjadi angka desimal presisi.
 */
export function parseSplitCurrencyInput(
  intText: string,
  centText: string
): number {
  const intDigits = intText.replace(/[^0-9]/g, '');
  const centDigits = centText
    .replace(/[^0-9]/g, '')
    .slice(0, 2)
    .padEnd(2, '0');
  const parsed = Number.parseFloat(`${intDigits || '0'}.${centDigits}`);
  return Number.isFinite(parsed) ? roundCurrency(parsed) : 0;
}

export interface FormatIDROptions {
  showSign?: boolean;
  type?: TransactionType;
}

/**
 * Memformat nominal ke format Rupiah Indonesia lengkap dengan 2 desimal (,00):
 * "Rp 25.000,00", "+Rp 1.000.000,00", "-Rp 15.500,00", "Rp 49.201.873,46".
 */
export function formatIDR(amount: number, options?: FormatIDROptions): string {
  const rounded = roundCurrency(amount);
  const absFixed = Math.abs(rounded).toFixed(2);
  const [intStr, decStr] = absFixed.split('.');
  const formattedInt = formatIntegerWithDots(Number(intStr));
  const absFormatted = `${formattedInt},${decStr ?? '00'}`;

  if (options?.type === 'income') {
    return `+Rp ${absFormatted}`;
  }
  if (options?.type === 'expense') {
    return `-Rp ${absFormatted}`;
  }
  if (options?.type === 'transfer') {
    return `Rp ${absFormatted}`;
  }

  if (rounded < 0) {
    return `-Rp ${absFormatted}`;
  }
  if (options?.showSign && rounded > 0) {
    return `+Rp ${absFormatted}`;
  }
  return `Rp ${absFormatted}`;
}

/**
 * Memformat nominal ringkas untuk sel kalender yang sempit (contoh: 1450000 -> "1,5jt", 42000 -> "42rb").
 */
export function formatCompactIDR(amount: number): string {
  const abs = Math.round(Math.abs(amount));
  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${val}M`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${val}jt`;
  }
  if (abs >= 1_000) {
    return `${Math.round(abs / 1_000)}rb`;
  }
  return String(abs);
}
