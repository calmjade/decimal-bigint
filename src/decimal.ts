import { canonicalize, MAX_ABS_SCALE, pow10, roundDiv } from './rounding.js';
import { type DecimalInput, type FormatOptions, RoundingMode } from './types.js';

const DECIMAL_RE = /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;

function assertIntegerScale(scale: number): void {
  if (!Number.isInteger(scale) || Math.abs(scale) > MAX_ABS_SCALE) {
    throw new RangeError(`Invalid scale: ${scale}`);
  }
}

function groupThousands(intPart: string, sep: string): string {
  if (!sep || intPart.length <= 3) {
    return intPart;
  }
  const firstGroupLen = intPart.length % 3 || 3;
  const chunks: string[] = [intPart.slice(0, firstGroupLen)];
  for (let i = firstGroupLen; i < intPart.length; i += 3) {
    chunks.push(intPart.slice(i, i + 3));
  }
  return chunks.join(sep);
}

function parseDecimalString(raw: string): { coeff: bigint; scale: number } {
  const trimmed = raw.trim();
  const match = DECIMAL_RE.exec(trimmed);
  if (!match) {
    throw new SyntaxError(`Invalid decimal string: "${raw}"`);
  }

  const sign = match[1];
  const intDigits = match[2] ?? '';
  const fracDigits = match[3] ?? match[4] ?? '';
  const expStr = match[5];

  const exp = expStr !== undefined ? Number(expStr) : 0;
  if (!Number.isSafeInteger(exp)) {
    throw new RangeError(`Exponent out of safe integer range in "${raw}"`);
  }

  const combined = intDigits + fracDigits;
  // Strip trailing zeros before checking scale bounds so e.g. "1.000000e-10000" canonicalizes first
  let end = combined.length;
  while (end > 0 && combined[end - 1] === '0') {
    end--;
  }
  if (end === 0) {
    return { coeff: 0n, scale: 0 };
  }
  const strippedTrailingZeros = combined.length - end;
  let coeff = BigInt(combined.slice(0, end));
  if (sign === '-') {
    coeff = -coeff;
  }

  const scale = fracDigits.length - strippedTrailingZeros - exp;
  if (!Number.isSafeInteger(scale) || Math.abs(scale) > MAX_ABS_SCALE) {
    throw new RangeError(`Scale out of supported range (${scale}) in "${raw}"`);
  }

  return canonicalize(coeff, scale);
}

function align(
  a: FixedDecimal,
  b: FixedDecimal,
): [bigint, bigint, number] {
  if (a.scale === b.scale) {
    return [a.coeff, b.coeff, a.scale];
  }
  if (Math.abs(a.scale - b.scale) > MAX_ABS_SCALE) {
    throw new RangeError(`Scale difference exceeds ${MAX_ABS_SCALE}`);
  }
  if (a.scale < b.scale) {
    return [a.coeff * pow10(b.scale - a.scale), b.coeff, b.scale];
  }
  return [a.coeff, b.coeff * pow10(a.scale - b.scale), a.scale];
}

/**
 * Immutable arbitrary-scale financial fixed-point decimal backed by native `BigInt`,
 * providing exact parity with `java.math.BigDecimal`.
 */
export class FixedDecimal {
  static readonly ZERO = new FixedDecimal(0n, 0);
  static readonly ONE = new FixedDecimal(1n, 0);

  readonly coeff: bigint;
  readonly scale: number;

  private constructor(coeff: bigint, scale: number) {
    this.coeff = coeff;
    this.scale = scale;
    Object.freeze(this);
  }

  private static fromCanonical(coeff: bigint, scale: number): FixedDecimal {
    if (!Number.isInteger(scale)) {
      throw new RangeError(`Invalid scale: ${scale}`);
    }
    if (coeff === 0n) return FixedDecimal.ZERO;
    const norm = canonicalize(coeff, scale);
    if (norm.coeff === 0n) return FixedDecimal.ZERO;
    if (norm.coeff === 1n && norm.scale === 0) return FixedDecimal.ONE;
    return new FixedDecimal(norm.coeff, norm.scale);
  }

  /**
   * Parses a string (including scientific notation), finite number, bigint, or `FixedDecimal`
   * into an immutable `FixedDecimal`. Rejects `NaN`, `Infinity`, and malformed strings.
   */
  static of(value: DecimalInput): FixedDecimal {
    if (value instanceof FixedDecimal) {
      return value;
    }
    if (typeof value === 'bigint') {
      return FixedDecimal.fromCanonical(value, 0);
    }
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) {
        throw new RangeError(`Cannot convert non-finite number to FixedDecimal: ${value}`);
      }
      if (value === 0) {
        return FixedDecimal.ZERO;
      }
      const { coeff, scale } = parseDecimalString(value.toString());
      return FixedDecimal.fromCanonical(coeff, scale);
    }
    if (typeof value === 'string') {
      const { coeff, scale } = parseDecimalString(value);
      return FixedDecimal.fromCanonical(coeff, scale);
    }
    if (
      typeof value === 'object' &&
      value !== null &&
      typeof value.coeff === 'bigint' &&
      typeof value.scale === 'number'
    ) {
      assertIntegerScale(value.scale);
      return FixedDecimal.fromCanonical(value.coeff, value.scale);
    }
    throw new TypeError(`Unsupported FixedDecimal input: ${String(value)}`);
  }

  /**
   * Sums all items in the iterable. Returns `FixedDecimal.ZERO` when empty.
   */
  static sum(items: Iterable<DecimalInput>): FixedDecimal {
    let acc = FixedDecimal.ZERO;
    for (const item of items) {
      acc = acc.add(item);
    }
    return acc;
  }

  /**
   * Returns the minimum value in the iterable. Throws `RangeError` when empty.
   */
  static min(items: Iterable<DecimalInput>): FixedDecimal {
    let best: FixedDecimal | undefined;
    for (const item of items) {
      const d = FixedDecimal.of(item);
      if (best === undefined || d.lt(best)) {
        best = d;
      }
    }
    if (best === undefined) {
      throw new RangeError('Cannot compute min of an empty collection');
    }
    return best;
  }

  /**
   * Returns the maximum value in the iterable. Throws `RangeError` when empty.
   */
  static max(items: Iterable<DecimalInput>): FixedDecimal {
    let best: FixedDecimal | undefined;
    for (const item of items) {
      const d = FixedDecimal.of(item);
      if (best === undefined || d.gt(best)) {
        best = d;
      }
    }
    if (best === undefined) {
      throw new RangeError('Cannot compute max of an empty collection');
    }
    return best;
  }

  /**
   * Computes the arithmetic mean of all items, dividing the exact sum by count with
   * the specified `scale` and `mode`. Throws `RangeError` when empty.
   */
  static avg(
    items: Iterable<DecimalInput>,
    scale = 24,
    mode: RoundingMode = RoundingMode.HALF_UP,
  ): FixedDecimal {
    let total = FixedDecimal.ZERO;
    let count = 0n;
    for (const item of items) {
      total = total.add(item);
      count += 1n;
    }
    if (count === 0n) {
      throw new RangeError('Cannot compute avg of an empty collection');
    }
    return total.div(count, scale, mode);
  }

  /** Exact addition (`this + other`). */
  add(other: DecimalInput): FixedDecimal {
    const b = FixedDecimal.of(other);
    if (b.coeff === 0n) return this;
    if (this.coeff === 0n) return b;
    const [ca, cb, scale] = align(this, b);
    return FixedDecimal.fromCanonical(ca + cb, scale);
  }

  /** Exact subtraction (`this - other`). */
  sub(other: DecimalInput): FixedDecimal {
    const b = FixedDecimal.of(other);
    if (b.coeff === 0n) return this;
    if (this.coeff === 0n) return b.negate();
    const [ca, cb, scale] = align(this, b);
    return FixedDecimal.fromCanonical(ca - cb, scale);
  }

  /** Exact multiplication (`this * other`). */
  mul(other: DecimalInput): FixedDecimal {
    const b = FixedDecimal.of(other);
    if (this.coeff === 0n || b.coeff === 0n) {
      return FixedDecimal.ZERO;
    }
    return FixedDecimal.fromCanonical(this.coeff * b.coeff, this.scale + b.scale);
  }

  /**
   * Division (`this / divisor`) rounded to `scale` decimal places using `mode`,
   * matching `BigDecimal.divide(divisor, scale, mode)`.
   */
  div(
    divisor: DecimalInput,
    scale = 24,
    mode: RoundingMode = RoundingMode.DOWN,
  ): FixedDecimal {
    assertIntegerScale(scale);
    const b = FixedDecimal.of(divisor);
    if (b.coeff === 0n) {
      throw new RangeError('Division by zero');
    }
    if (this.coeff === 0n) {
      return FixedDecimal.ZERO;
    }

    const shift = scale + b.scale - this.scale;
    if (Math.abs(shift) > MAX_ABS_SCALE) {
      throw new RangeError(`Division scale shift exceeds ${MAX_ABS_SCALE}: ${shift}`);
    }
    let num = shift >= 0 ? this.coeff * pow10(shift) : this.coeff;
    let den = shift >= 0 ? b.coeff : b.coeff * pow10(-shift);
    if (den < 0n) {
      num = -num;
      den = -den;
    }

    const quotient = roundDiv(num, den, mode);
    return FixedDecimal.fromCanonical(quotient, scale);
  }

  /**
   * Computes exact integer quotient (`divideToIntegralValue`) and remainder (`this - q * divisor`)
   * matching `java.math.BigDecimal.divideAndRemainder`.
   */
  divMod(divisor: DecimalInput): [FixedDecimal, FixedDecimal] {
    const b = FixedDecimal.of(divisor);
    if (b.coeff === 0n) {
      throw new RangeError('Division by zero');
    }
    if (this.coeff === 0n) {
      return [FixedDecimal.ZERO, FixedDecimal.ZERO];
    }
    const [ca, cb, scale] = align(this, b);
    const q = ca / cb;
    const r = ca % cb;
    return [FixedDecimal.fromCanonical(q, 0), FixedDecimal.fromCanonical(r, scale)];
  }

  /**
   * Computes exact remainder of `this / divisor` (`this.divMod(divisor)[1]`).
   */
  mod(divisor: DecimalInput): FixedDecimal {
    return this.divMod(divisor)[1];
  }

  /**
   * Raises `this` to a non-negative integer `exponent` (`BigDecimal.pow`).
   */
  pow(exponent: number): FixedDecimal {
    if (!Number.isInteger(exponent) || exponent < 0 || exponent > MAX_ABS_SCALE) {
      throw new RangeError(
        `Exponent must be a non-negative integer <= ${MAX_ABS_SCALE}, got ${exponent}`,
      );
    }
    if (exponent === 0) {
      return FixedDecimal.ONE;
    }
    if (this.coeff === 0n) {
      return FixedDecimal.ZERO;
    }
    if (exponent === 1) {
      return this;
    }
    const nextScale = this.scale * exponent;
    if (nextScale > MAX_ABS_SCALE) {
      throw new RangeError(`Resulting scale exceeds ${MAX_ABS_SCALE}: ${nextScale}`);
    }
    const absDigits = (this.coeff < 0n ? -this.coeff : this.coeff).toString().length;
    if (absDigits * exponent > MAX_ABS_SCALE * 10) {
      throw new RangeError(`Resulting precision exceeds supported limit (${absDigits * exponent} digits)`);
    }
    return FixedDecimal.fromCanonical(this.coeff ** BigInt(exponent), nextScale);
  }

  /**
   * Rounds this value to `scale` decimal places (supports negative `scale` such as `-2`
   * for hundred-unit rounding) using `mode` (default `RoundingMode.HALF_UP`).
   */
  round(scale: number, mode: RoundingMode = RoundingMode.HALF_UP): FixedDecimal {
    assertIntegerScale(scale);
    const diff = this.scale - scale;
    if (diff <= 0 || this.coeff === 0n) {
      return this;
    }
    if (diff > MAX_ABS_SCALE) {
      throw new RangeError(`Rounding scale difference exceeds ${MAX_ABS_SCALE}: ${diff}`);
    }
    const rounded = roundDiv(this.coeff, pow10(diff), mode);
    return FixedDecimal.fromCanonical(rounded, scale);
  }

  /** Returns `-1`, `0`, or `1` indicating sign (`BigDecimal.signum`). */
  signum(): -1 | 0 | 1 {
    if (this.coeff > 0n) return 1;
    if (this.coeff < 0n) return -1;
    return 0;
  }

  /** Clamps `this` to the inclusive range `[min, max]`. Throws `RangeError` if `min > max`. */
  clamp(min: DecimalInput, max: DecimalInput): FixedDecimal {
    const low = FixedDecimal.of(min);
    const high = FixedDecimal.of(max);
    if (low.gt(high)) {
      throw new RangeError(`Invalid clamp range: min (${low.toString()}) > max (${high.toString()})`);
    }
    if (this.lt(low)) return low;
    if (this.gt(high)) return high;
    return this;
  }

  /** Returns `|this|`. */
  abs(): FixedDecimal {
    return this.coeff < 0n ? this.negate() : this;
  }

  /** Returns `-this`. */
  negate(): FixedDecimal {
    if (this.coeff === 0n) return FixedDecimal.ZERO;
    if (this.coeff === -1n && this.scale === 0) return FixedDecimal.ONE;
    return new FixedDecimal(-this.coeff, this.scale);
  }

  /**
   * Compares `this` to `other`: returns `-1` if less, `0` if equal, `1` if greater.
   */
  compare(other: DecimalInput): -1 | 0 | 1 {
    const b = FixedDecimal.of(other);
    if (this === b) return 0;
    if (this.coeff === 0n) return b.coeff === 0n ? 0 : b.coeff > 0n ? -1 : 1;
    if (b.coeff === 0n) return this.coeff > 0n ? 1 : -1;
    if (this.coeff < 0n && b.coeff > 0n) return -1;
    if (this.coeff > 0n && b.coeff < 0n) return 1;
    const [ca, cb] = align(this, b);
    if (ca < cb) return -1;
    if (ca > cb) return 1;
    return 0;
  }

  /** Returns `true` if `this` is numerically equal to `other`. */
  equals(other: DecimalInput): boolean {
    return this.compare(other) === 0;
  }

  /** Returns `true` if `this > other`. */
  gt(other: DecimalInput): boolean {
    return this.compare(other) > 0;
  }

  /** Returns `true` if `this >= other`. */
  gte(other: DecimalInput): boolean {
    return this.compare(other) >= 0;
  }

  /** Returns `true` if `this < other`. */
  lt(other: DecimalInput): boolean {
    return this.compare(other) < 0;
  }

  /** Returns `true` if `this <= other`. */
  lte(other: DecimalInput): boolean {
    return this.compare(other) <= 0;
  }

  /** Returns `true` if `this === 0`. */
  isZero(): boolean {
    return this.coeff === 0n;
  }

  /** Returns `true` if `this < 0`. */
  isNegative(): boolean {
    return this.coeff < 0n;
  }

  /** Returns `true` if `this > 0`. */
  isPositive(): boolean {
    return this.coeff > 0n;
  }

  /**
   * Returns the canonical non-scientific fixed-point decimal string without unnecessary trailing zeros.
   */
  toString(): string {
    if (this.coeff === 0n) {
      return '0';
    }
    const neg = this.coeff < 0n;
    const digits = (neg ? -this.coeff : this.coeff).toString();
    const sign = neg ? '-' : '';
    if (this.scale === 0) {
      return sign + digits;
    }
    if (digits.length <= this.scale) {
      return `${sign}0.${'0'.repeat(this.scale - digits.length)}${digits}`;
    }
    const split = digits.length - this.scale;
    return `${sign}${digits.slice(0, split)}.${digits.slice(split)}`;
  }

  /**
   * Rounds to `scale` decimal places using `mode` and pads trailing decimal zeros when `scale > 0`.
   */
  toFixed(scale = 2, mode: RoundingMode = RoundingMode.HALF_UP): string {
    assertIntegerScale(scale);
    const rounded = this.round(scale, mode);
    const str = rounded.toString();
    if (scale <= 0) {
      return str;
    }
    const dotIdx = str.indexOf('.');
    if (dotIdx === -1) {
      return `${str}.${'0'.repeat(scale)}`;
    }
    const fracLen = str.length - dotIdx - 1;
    if (fracLen >= scale) {
      return str;
    }
    return `${str}${'0'.repeat(scale - fracLen)}`;
  }

  /**
   * Formats the decimal with optional rounding, thousands separator, currency prefix, and suffix.
   */
  format(options: FormatOptions = {}): string {
    const {
      scale,
      mode = RoundingMode.HALF_UP,
      thousandsSeparator = ',',
      decimalSeparator = '.',
      prefix = '',
      suffix = '',
    } = options;

    const raw = scale !== undefined ? this.toFixed(scale, mode) : this.toString();
    const isNeg = raw.startsWith('-');
    const unsigned = isNeg ? raw.slice(1) : raw;
    const dotIdx = unsigned.indexOf('.');
    const intPart = dotIdx === -1 ? unsigned : unsigned.slice(0, dotIdx);
    const fracDigits = dotIdx === -1 ? '' : unsigned.slice(dotIdx + 1);
    const fracPart = fracDigits ? `${decimalSeparator}${fracDigits}` : '';
    const groupedInt = groupThousands(intPart, thousandsSeparator);

    return `${isNeg ? '-' : ''}${prefix}${groupedInt}${fracPart}${suffix}`;
  }

  /**
   * Converts to a standard IEEE-754 `number` (may lose precision for large values).
   */
  toNumber(): number {
    return Number(this.toString());
  }

  /**
   * Serializes cleanly in `JSON.stringify` as a canonical decimal string.
   */
  toJSON(): string {
    return this.toString();
  }
}
