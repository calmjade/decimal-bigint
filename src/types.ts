/**
 * Rounding strategies aligned with `java.math.RoundingMode`.
 */
export const RoundingMode = {
  /** Round towards nearest neighbor; ties round away from zero. */
  HALF_UP: 'HALF_UP',
  /** Round towards nearest neighbor; ties round towards zero. */
  HALF_DOWN: 'HALF_DOWN',
  /** Round towards nearest neighbor; ties round towards the even neighbor (banker's rounding). */
  HALF_EVEN: 'HALF_EVEN',
  /** Round towards zero (truncate). */
  DOWN: 'DOWN',
  /** Round away from zero. */
  UP: 'UP',
  /** Round towards positive infinity. */
  CEILING: 'CEILING',
  /** Round towards negative infinity. */
  FLOOR: 'FLOOR',
  /** Assert exact result without rounding; throws `RangeError` if rounding is required. */
  UNNECESSARY: 'UNNECESSARY',
} as const;

export type RoundingMode = (typeof RoundingMode)[keyof typeof RoundingMode];

/**
 * Values accepted by `FixedDecimal.of` and arithmetic/comparison methods.
 */
export type DecimalInput =
  | { readonly coeff: bigint; readonly scale: number }
  | string
  | number
  | bigint;

/**
 * Formatting options for `FixedDecimal.format`.
 */
export interface FormatOptions {
  /** Number of decimal places to display; if omitted, uses canonical precision without rounding. */
  scale?: number;
  /** Rounding mode used when `scale` is specified (default: `RoundingMode.HALF_UP`). */
  mode?: RoundingMode;
  /** Thousands grouping separator (default: `','`). Pass `''` to disable grouping. */
  thousandsSeparator?: string;
  /** Decimal separator (default: `'.'`). */
  decimalSeparator?: string;
  /** Prefix placed after any minus sign (e.g. `'$'`, `'¥'`). */
  prefix?: string;
  /** Suffix appended at the end (e.g. `'%'`). */
  suffix?: string;
}
