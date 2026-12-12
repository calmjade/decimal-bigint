import { describe, expect, it } from 'vitest';
import { FixedDecimal, RoundingMode } from '../src/index.js';

describe('FixedDecimal Core Library', () => {
  describe('parsing and construction', () => {
    it('parses strings, scientific notation, numbers, bigints, and FixedDecimal instances', () => {
      expect(FixedDecimal.of('0').toString()).toBe('0');
      expect(FixedDecimal.of('-0.000').toString()).toBe('0');
      expect(FixedDecimal.of('  +42.500 ').toString()).toBe('42.5');
      expect(FixedDecimal.of('.5').toString()).toBe('0.5');
      expect(FixedDecimal.of('-.25').toString()).toBe('-0.25');
      expect(FixedDecimal.of('123.').toString()).toBe('123');
      expect(FixedDecimal.of('1.23e-4').toString()).toBe('0.000123');
      expect(FixedDecimal.of('-2.5E+3').toString()).toBe('-2500');
      expect(FixedDecimal.of(0.1).add(0.2).toString()).toBe('0.3');
      expect(FixedDecimal.of(-0).toString()).toBe('0');
      expect(FixedDecimal.of(1e-7).toString()).toBe('0.0000001');
      expect(FixedDecimal.of(1234567890123456789012345n).toString()).toBe(
        '1234567890123456789012345',
      );

      const original = FixedDecimal.of('99.95');
      expect(FixedDecimal.of(original)).toBe(original);
      expect(FixedDecimal.of({ coeff: 9995n, scale: 2 }).equals(original)).toBe(true);
    });

    it('rejects NaN, Infinity, and invalid strings', () => {
      expect(() => FixedDecimal.of(Number.NaN)).toThrow(RangeError);
      expect(() => FixedDecimal.of(Number.POSITIVE_INFINITY)).toThrow(RangeError);
      expect(() => FixedDecimal.of(Number.NEGATIVE_INFINITY)).toThrow(RangeError);
      expect(() => FixedDecimal.of('')).toThrow(SyntaxError);
      expect(() => FixedDecimal.of('   ')).toThrow(SyntaxError);
      expect(() => FixedDecimal.of('.')).toThrow(SyntaxError);
      expect(() => FixedDecimal.of('abc')).toThrow(SyntaxError);
      expect(() => FixedDecimal.of('1.2.3')).toThrow(SyntaxError);
      expect(() => FixedDecimal.of('1e')).toThrow(SyntaxError);
    });

    it('is immutable and canonical', () => {
      const a = FixedDecimal.of('10.200');
      expect(Object.isFrozen(a)).toBe(true);
      expect(a.coeff).toBe(102n);
      expect(a.scale).toBe(1);

      const b = a.add('5.3');
      expect(a.toString()).toBe('10.2');
      expect(b.toString()).toBe('15.5');
    });
  });

  describe('arithmetic operations', () => {
    it('solves classic IEEE-754 floating-point pitfalls', () => {
      expect(FixedDecimal.of('0.1').add('0.2').toString()).toBe('0.3');
      expect(FixedDecimal.of('0.3').sub('0.1').toString()).toBe('0.2');
      expect(FixedDecimal.of('19.9').mul('100').toString()).toBe('1990');
      expect(FixedDecimal.of('1.005').mul('100').toString()).toBe('100.5');
    });

    it('handles div defaults, custom scale/mode, and division by zero', () => {
      expect(FixedDecimal.of(1).div(8).toString()).toBe('0.125');
      expect(FixedDecimal.of(1).div(3).toString()).toBe('0.333333333333333333333333');
      expect(FixedDecimal.of(0).div(7).toString()).toBe('0');
      expect(() => FixedDecimal.of(10).div(0)).toThrow(RangeError);
      expect(() => FixedDecimal.of(10).div('0.000')).toThrow(RangeError);
    });

    it('supports abs and negate', () => {
      expect(FixedDecimal.of('-12.34').abs().toString()).toBe('12.34');
      expect(FixedDecimal.of('12.34').abs().toString()).toBe('12.34');
      expect(FixedDecimal.of('12.34').negate().toString()).toBe('-12.34');
      expect(FixedDecimal.of('-12.34').negate().toString()).toBe('12.34');
      expect(FixedDecimal.of('-1').negate()).toBe(FixedDecimal.ONE);
      expect(FixedDecimal.ZERO.negate()).toBe(FixedDecimal.ZERO);
    });

    it('supports divMod, mod, and pow', () => {
      const [q1, r1] = FixedDecimal.of('10.5').divMod('3');
      expect(q1.toString()).toBe('3');
      expect(r1.toString()).toBe('1.5');

      const [q2, r2] = FixedDecimal.of('-10.5').divMod('3');
      expect(q2.toString()).toBe('-3');
      expect(r2.toString()).toBe('-1.5');
      expect(FixedDecimal.of('-10.5').mod('3').toString()).toBe('-1.5');

      expect(() => FixedDecimal.of('1').divMod('0')).toThrow(RangeError);
      expect(FixedDecimal.of('0').pow(0)).toBe(FixedDecimal.ONE);
      expect(FixedDecimal.of('0').pow(5)).toBe(FixedDecimal.ZERO);
      expect(FixedDecimal.of('1.1').pow(3).toString()).toBe('1.331');
      expect(FixedDecimal.of('-2.5').pow(2).toString()).toBe('6.25');
      expect(() => FixedDecimal.of('2').pow(-1)).toThrow(RangeError);
    });

    it('enforces MAX_ABS_SCALE DoS bounds while canonicalizing trailing zeros first', () => {
      expect(FixedDecimal.of('1.000000e-10000').scale).toBe(10_000);
      expect(FixedDecimal.of('100000e-10004').scale).toBe(9_999);
      expect(() => FixedDecimal.of('1e-10001')).toThrow(RangeError);
      expect(() => FixedDecimal.of('1e-6000').mul('1e-6000')).toThrow(RangeError);
      expect(() => FixedDecimal.of('1').div('3', 10_001)).toThrow(RangeError);
      expect(() => FixedDecimal.of('0.001').round(-10_000)).toThrow(RangeError);
      expect(() => FixedDecimal.of('0.01').pow(6000)).toThrow(RangeError);
    });
  });

  describe('rounding edge cases', () => {
    it('supports negative scale rounding across all 6 modes', () => {
      expect(FixedDecimal.of('149.5').round(-2, RoundingMode.HALF_UP).toString()).toBe('100');
      expect(FixedDecimal.of('150').round(-2, RoundingMode.HALF_UP).toString()).toBe('200');
      expect(FixedDecimal.of('-150').round(-2, RoundingMode.HALF_UP).toString()).toBe('-200');
      expect(FixedDecimal.of('250').round(-2, RoundingMode.HALF_EVEN).toString()).toBe('200');
      expect(FixedDecimal.of('350').round(-2, RoundingMode.HALF_EVEN).toString()).toBe('400');
      expect(FixedDecimal.of('100.01').round(-2, RoundingMode.CEILING).toString()).toBe('200');
      expect(FixedDecimal.of('-100.01').round(-2, RoundingMode.CEILING).toString()).toBe('-100');
      expect(FixedDecimal.of('-100.01').round(-2, RoundingMode.FLOOR).toString()).toBe('-200');
      expect(FixedDecimal.of('199.99').round(-2, RoundingMode.DOWN).toString()).toBe('100');
      expect(FixedDecimal.of('-199.99').round(-2, RoundingMode.UP).toString()).toBe('-200');
    });

    it('is a no-op when target scale >= current scale', () => {
      const val = FixedDecimal.of('12.34');
      expect(val.round(5)).toBe(val);
      expect(val.round(2)).toBe(val);
    });

    it('supports HALF_DOWN and UNNECESSARY rounding modes', () => {
      expect(FixedDecimal.of('1.235').round(2, RoundingMode.HALF_DOWN).toString()).toBe('1.23');
      expect(FixedDecimal.of('1.236').round(2, RoundingMode.HALF_DOWN).toString()).toBe('1.24');
      expect(FixedDecimal.of('-1.235').round(2, RoundingMode.HALF_DOWN).toString()).toBe('-1.23');

      expect(FixedDecimal.of('1.230').round(2, RoundingMode.UNNECESSARY).toString()).toBe('1.23');
      expect(() => FixedDecimal.of('1.231').round(2, RoundingMode.UNNECESSARY)).toThrow(RangeError);
      expect(() => FixedDecimal.of('1').div('3', 2, RoundingMode.UNNECESSARY)).toThrow(RangeError);
      expect(FixedDecimal.of('1').div('4', 2, RoundingMode.UNNECESSARY).toString()).toBe('0.25');
    });
  });

  describe('comparisons and predicates', () => {
    it('compares accurately regardless of scale representation', () => {
      const a = FixedDecimal.of('10.50');
      const b = FixedDecimal.of('10.5');
      const c = FixedDecimal.of('10.51');

      expect(a.compare(b)).toBe(0);
      expect(a.equals(b)).toBe(true);
      expect(a.compare(c)).toBe(-1);
      expect(c.compare(a)).toBe(1);

      expect(a.gt('10.49')).toBe(true);
      expect(a.gte('10.5')).toBe(true);
      expect(a.lt('10.51')).toBe(true);
      expect(a.lte('10.50')).toBe(true);

      expect(FixedDecimal.ZERO.isZero()).toBe(true);
      expect(FixedDecimal.ZERO.isPositive()).toBe(false);
      expect(FixedDecimal.ZERO.isNegative()).toBe(false);
      expect(FixedDecimal.of('-0.001').isNegative()).toBe(true);
      expect(FixedDecimal.of('0.001').isPositive()).toBe(true);

      expect(FixedDecimal.of('-5').signum()).toBe(-1);
      expect(FixedDecimal.ZERO.signum()).toBe(0);
      expect(FixedDecimal.of('5').signum()).toBe(1);

      expect(FixedDecimal.of('150').clamp('0', '100').toString()).toBe('100');
      expect(FixedDecimal.of('-5').clamp('0', '100').toString()).toBe('0');
      expect(FixedDecimal.of('42.5').clamp('0', '100').toString()).toBe('42.5');
      expect(() => FixedDecimal.of('50').clamp('100', '10')).toThrow(RangeError);
    });
  });

  describe('formatting and serialization', () => {
    it('formats with toFixed and format options', () => {
      expect(FixedDecimal.of('1.2').toFixed(2)).toBe('1.20');
      expect(FixedDecimal.of('1').toFixed(4)).toBe('1.0000');
      expect(FixedDecimal.of('0').toFixed(2)).toBe('0.00');
      expect(FixedDecimal.of('1.995').toFixed(2, RoundingMode.HALF_UP)).toBe('2.00');
      expect(FixedDecimal.of('149.5').toFixed(-2, RoundingMode.HALF_UP)).toBe('100');

      expect(FixedDecimal.of('1234567.8').format({ scale: 2, prefix: '¥' })).toBe('¥1,234,567.80');
      expect(FixedDecimal.of('-1234.5').format({ scale: 2, prefix: '$' })).toBe('-$1,234.50');
      expect(
        FixedDecimal.of('12345.678').format({ thousandsSeparator: ' ', suffix: ' EUR' }),
      ).toBe('12 345.678 EUR');
      expect(
        FixedDecimal.of('1234567.89').format({
          scale: 2,
          thousandsSeparator: '.',
          decimalSeparator: ',',
          suffix: ' €',
        }),
      ).toBe('1.234.567,89 €');
      expect(FixedDecimal.of('1234.5').format({ thousandsSeparator: '' })).toBe('1234.5');
    });

    it('serializes cleanly via toJSON and converts via toNumber', () => {
      const price = FixedDecimal.of('19.99');
      expect(JSON.stringify({ price })).toBe('{"price":"19.99"}');
      expect(price.toNumber()).toBe(19.99);
    });
  });

  describe('static aggregations', () => {
    it('computes sum, min, max, and avg', () => {
      const items = ['10.1', '20.2', '30.3', '-5.6'];
      expect(FixedDecimal.sum(items).toString()).toBe('55');
      expect(FixedDecimal.min(items).toString()).toBe('-5.6');
      expect(FixedDecimal.max(items).toString()).toBe('30.3');
      expect(FixedDecimal.avg(items, 2, RoundingMode.HALF_UP).toString()).toBe('13.75');
      expect(FixedDecimal.avg(['1', '2', '3'], 2, RoundingMode.HALF_UP).toString()).toBe('2');
      expect(FixedDecimal.avg(['1', '1', '2'], 4, RoundingMode.HALF_EVEN).toString()).toBe(
        '1.3333',
      );
    });

    it('handles empty collections consistently', () => {
      expect(FixedDecimal.sum([]).toString()).toBe('0');
      expect(() => FixedDecimal.min([])).toThrow(RangeError);
      expect(() => FixedDecimal.max([])).toThrow(RangeError);
      expect(() => FixedDecimal.avg([])).toThrow(RangeError);
    });
  });
});
