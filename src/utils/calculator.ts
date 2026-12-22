import { roundCurrency } from './currency';

const MAX_EXPRESSION_LENGTH = 64;
const OPERATORS = new Set(['+', '-', '*', '/']);

export function isCalcOperator(token: string): boolean {
  return OPERATORS.has(token);
}

/**
 * Evaluator aritmatika aman tanpa eval/Function.
 * Mendukung operator +, -, *, / dengan prioritas standar (× dan ÷ lebih dulu)
 * dan koma desimal Indonesia (,).
 */
export function evaluateCalcExpression(rawExpr: string): {
  value: number | null;
  error: string | null;
} {
  let expr = rawExpr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '.')
    .replace(/\s+/g, '');

  // Buang operator di akhir ekspresi saat user masih mengetik (agar live preview tetap jalan)
  while (expr.length > 0 && OPERATORS.has(expr[expr.length - 1] ?? '')) {
    expr = expr.slice(0, -1);
  }

  if (!expr) {
    return { value: 0, error: null };
  }

  const tokens: string[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i] ?? '';
    const prevToken = tokens[tokens.length - 1];
    const isUnaryMinus =
      ch === '-' && (tokens.length === 0 || (prevToken !== undefined && OPERATORS.has(prevToken)));

    if ((ch >= '0' && ch <= '9') || ch === '.' || isUnaryMinus) {
      let numStr = ch;
      let dotCount = ch === '.' ? 1 : 0;
      i += 1;
      while (i < expr.length) {
        const next = expr[i] ?? '';
        if (next >= '0' && next <= '9') {
          numStr += next;
          i += 1;
        } else if (next === '.' && dotCount === 0) {
          dotCount += 1;
          numStr += next;
          i += 1;
        } else {
          break;
        }
      }
      if (numStr === '-' || numStr === '.' || numStr === '-.') {
        continue;
      }
      tokens.push(numStr);
      continue;
    }

    if (OPERATORS.has(ch)) {
      tokens.push(ch);
      i += 1;
      continue;
    }

    return { value: null, error: 'Ekspresi tidak valid' };
  }

  if (tokens.length === 0) {
    return { value: 0, error: null };
  }

  // Pass 1: perkalian & pembagian
  const collapsed: Array<number | string> = [];
  let idx = 0;
  while (idx < tokens.length) {
    const tok = tokens[idx] ?? '';
    if (tok === '*' || tok === '/') {
      const left = collapsed.pop();
      const rightRaw = tokens[idx + 1];
      if (typeof left !== 'number' || rightRaw === undefined) {
        return { value: null, error: 'Ekspresi tidak lengkap' };
      }
      const right = Number(rightRaw);
      if (!Number.isFinite(right)) {
        return { value: null, error: 'Angka tidak valid' };
      }
      if (tok === '/') {
        if (right === 0) {
          return { value: null, error: 'Tidak bisa dibagi 0' };
        }
        collapsed.push(left / right);
      } else {
        collapsed.push(left * right);
      }
      idx += 2;
      continue;
    }

    if (OPERATORS.has(tok)) {
      collapsed.push(tok);
    } else {
      const num = Number(tok);
      if (!Number.isFinite(num)) {
        return { value: null, error: 'Angka tidak valid' };
      }
      collapsed.push(num);
    }
    idx += 1;
  }

  // Pass 2: penjumlahan & pengurangan
  let result = typeof collapsed[0] === 'number' ? collapsed[0] : 0;
  let k = 1;
  while (k < collapsed.length) {
    const op = collapsed[k];
    const rhs = collapsed[k + 1];
    if (typeof rhs !== 'number') {
      break;
    }
    if (op === '+') {
      result += rhs;
    } else if (op === '-') {
      result -= rhs;
    }
    k += 2;
  }

  if (!Number.isFinite(result)) {
    return { value: null, error: 'Hasil terlalu besar' };
  }

  return { value: roundCurrency(result), error: null };
}

function formatNumberChunk(raw: string): string {
  const [intPart, decPart] = raw.split(',');
  const cleanedInt = (intPart ?? '').replace(/^0+(?=\d)/, '');
  const formattedInt = (cleanedInt || (intPart ? '0' : '')).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    '.'
  );
  if (decPart !== undefined) {
    return `${formattedInt},${decPart}`;
  }
  return formattedInt;
}

export function formatCalcDisplay(rawExpr: string): string {
  if (!rawExpr) {
    return '0';
  }
  const parts = rawExpr.split(/([+\-*/])/);
  return parts
    .map((part) => {
      if (part === '+') return ' + ';
      if (part === '-') return ' − ';
      if (part === '*') return ' × ';
      if (part === '/') return ' ÷ ';
      return formatNumberChunk(part);
    })
    .join('')
    .trim();
}

export function appendCalcToken(current: string, token: string): string {
  if (current.length >= MAX_EXPRESSION_LENGTH && token !== 'C' && token !== 'BACK') {
    return current;
  }

  if (OPERATORS.has(token)) {
    if (!current) {
      return token === '-' ? '-' : '';
    }
    const last = current[current.length - 1] ?? '';
    if (OPERATORS.has(last)) {
      return current.slice(0, -1) + token;
    }
    if (last === ',') {
      return current.slice(0, -1) + token;
    }
    return current + token;
  }

  if (token === ',') {
    const chunks = current.split(/[+\-*/]/);
    const activeChunk = chunks[chunks.length - 1] ?? '';
    if (activeChunk.includes(',')) {
      return current;
    }
    if (!activeChunk) {
      return `${current}0,`;
    }
    return `${current},`;
  }

  // Digit ('0'-'9' or '00' or '000')
  const chunks = current.split(/[+\-*/]/);
  const activeChunk = chunks[chunks.length - 1] ?? '';
  if (activeChunk.includes(',')) {
    const decPart = activeChunk.split(',')[1] ?? '';
    const remaining = Math.max(0, 2 - decPart.length);
    if (remaining === 0) {
      return current;
    }
    return current + token.slice(0, remaining);
  }

  if (activeChunk === '0') {
    if (token === '0' || token === '00' || token === '000') {
      return current;
    }
    return current.slice(0, -1) + token;
  }

  if (!activeChunk && (token === '00' || token === '000')) {
    return current;
  }

  return current + token;
}

export function amountToCalcExpression(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    return '';
  }
  const rounded = roundCurrency(amount);
  const intPart = Math.floor(rounded);
  const cents = Math.round((rounded - intPart) * 100);
  if (cents > 0) {
    return `${intPart},${String(cents).padStart(2, '0').replace(/0$/, '')}`;
  }
  return String(intPart);
}
