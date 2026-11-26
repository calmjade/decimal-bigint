import { describe, expect, it } from 'vitest';
import { FixedDecimal, RoundingMode } from '../src/index.js';
import goldenVectors from './golden-vectors.json' with { type: 'json' };

type GoldenVector =
  | {
      id: string;
      op: 'round';
      input: string;
      scale: number;
      mode: RoundingMode;
      expected: string;
    }
  | {
      id: string;
      op: 'div';
      a: string;
      b: string;
      scale: number;
      mode: RoundingMode;
      expected: string;
    }
  | {
      id: string;
      op: 'add' | 'sub' | 'mul';
      a: string;
      b: string;
      expected: string;
    }
  | {
      id: string;
      op: 'pipeline_mul_div_round';
      a: string;
      b: string;
      c: string;
      scale: number;
      mode: RoundingMode;
      expected: string;
    };

const vectors = goldenVectors as GoldenVector[];

describe('Java BigDecimal Golden Vectors Cross-Verification', () => {
  it('contains at least 100 golden vectors', () => {
    expect(vectors.length).toBeGreaterThanOrEqual(100);
  });

  for (const vec of vectors) {
    it(`matches Java BigDecimal for ${vec.id} (${vec.op})`, () => {
      let actual: FixedDecimal;
      switch (vec.op) {
        case 'round':
          actual = FixedDecimal.of(vec.input).round(vec.scale, vec.mode);
          break;
        case 'div':
          actual = FixedDecimal.of(vec.a).div(vec.b, vec.scale, vec.mode);
          break;
        case 'add':
          actual = FixedDecimal.of(vec.a).add(vec.b);
          break;
        case 'sub':
          actual = FixedDecimal.of(vec.a).sub(vec.b);
          break;
        case 'mul':
          actual = FixedDecimal.of(vec.a).mul(vec.b);
          break;
        case 'pipeline_mul_div_round':
          actual = FixedDecimal.of(vec.a)
            .mul(vec.b)
            .div(vec.c, 24, RoundingMode.DOWN)
            .round(vec.scale, vec.mode);
          break;
      }

      expect(actual.toString()).toBe(vec.expected);
    });
  }
});
