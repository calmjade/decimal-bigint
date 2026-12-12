import { RoundingMode } from './types.js';

export const MAX_ABS_SCALE = 10_000;

const POW10_CACHE: readonly bigint[] = Array.from({ length: 37 }, (_, i) => 10n ** BigInt(i));
const CHUNK_POW10 = 10_000_000n;
const CHUNK_DIGITS = 7;

/**
 * Returns `10^exp` as a `bigint` for non-negative integer `exp` within `MAX_ABS_SCALE`.
 */
export function pow10(exp: number): bigint {
  if (!Number.isInteger(exp) || exp < 0 || exp > MAX_ABS_SCALE) {
    throw new RangeError(
      `Expected non-negative integer exponent <= ${MAX_ABS_SCALE}, got ${exp}`,
    );
  }
  const cached = POW10_CACHE[exp];
  return cached !== undefined ? cached : 10n ** BigInt(exp);
}

/**
 * Normalizes `(coeff, scale)` to canonical form:
 * - Zero always has `coeff = 0n, scale = 0`.
 * - Negative scales are expanded so `scale >= 0`.
 * - Trailing decimal zeros (`coeff % 10n === 0n` while `scale > 0`) are stripped.
 */
export function canonicalize(
  coeff: bigint,
  scale: number,
): { coeff: bigint; scale: number } {
  if (!Number.isInteger(scale)) {
    throw new RangeError(`Expected integer scale, got ${scale}`);
  }
  if (coeff === 0n) {
    return { coeff: 0n, scale: 0 };
  }
  if (scale < 0) {
    if (-scale > MAX_ABS_SCALE) {
      throw new RangeError(`Scale out of supported range (${scale})`);
    }
    return { coeff: coeff * pow10(-scale), scale: 0 };
  }
  let c = coeff;
  let s = scale;
  while (s >= CHUNK_DIGITS && c % CHUNK_POW10 === 0n) {
    c /= CHUNK_POW10;
    s -= CHUNK_DIGITS;
  }
  while (s > 0 && c % 10n === 0n) {
    c /= 10n;
    s -= 1;
  }
  if (s > MAX_ABS_SCALE) {
    throw new RangeError(`Scale out of supported range (${s})`);
  }
  return { coeff: c, scale: s };
}

/**
 * Exact integer division `num / den` (`den > 0n`) rounded according to `mode`,
 * matching `java.math.BigDecimal` rounding semantics.
 */
export function roundDiv(num: bigint, den: bigint, mode: RoundingMode): bigint {
  if (den <= 0n) {
    throw new RangeError('Denominator must be positive');
  }
  const q = num / den;
  const r = num % den;
  if (r === 0n) {
    return q;
  }

  const isNeg = num < 0n;
  const step = isNeg ? -1n : 1n;
  const absR = r < 0n ? -r : r;

  switch (mode) {
    case RoundingMode.DOWN:
      return q;
    case RoundingMode.UP:
      return q + step;
    case RoundingMode.CEILING:
      return isNeg ? q : q + 1n;
    case RoundingMode.FLOOR:
      return isNeg ? q - 1n : q;
    case RoundingMode.HALF_UP:
      return absR * 2n >= den ? q + step : q;
    case RoundingMode.HALF_DOWN:
      return absR * 2n > den ? q + step : q;
    case RoundingMode.HALF_EVEN: {
      const doubled = absR * 2n;
      if (doubled > den) return q + step;
      if (doubled < den) return q;
      return q % 2n !== 0n ? q + step : q;
    }
    case RoundingMode.UNNECESSARY:
      throw new RangeError('Rounding necessary');
    default:
      throw new RangeError(`Unsupported rounding mode: ${String(mode)}`);
  }
}
