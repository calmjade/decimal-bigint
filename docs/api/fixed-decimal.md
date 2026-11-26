# FixedDecimal & RoundingMode API

## `RoundingMode`

```ts
export enum RoundingMode {
  HALF_UP = 'HALF_UP',
  HALF_EVEN = 'HALF_EVEN',
  DOWN = 'DOWN',
  UP = 'UP',
  CEILING = 'CEILING',
  FLOOR = 'FLOOR',
}
```

## `FixedDecimal`

不可变高精度定点数类，内部由只读属性 `{ coeff: bigint, scale: number }` 驱动并经过规范化处理。

### 静态常量与构造

- `FixedDecimal.ZERO`: 常量 `0`
- `FixedDecimal.ONE`: 常量 `1`
- `FixedDecimal.of(value: DecimalInput): FixedDecimal`
  支持字符串（含科学计数法如 `"1.23e-4"`）、有限 `number`、`bigint`、`FixedDecimal` 或 `{ coeff, scale }`。遇到 `NaN`、`Infinity` 或非法字符串时抛出异常。

### 静态聚合方法

- `FixedDecimal.sum(items: Iterable<DecimalInput>): FixedDecimal`
  空集合返回 `FixedDecimal.ZERO`。
- `FixedDecimal.min(items: Iterable<DecimalInput>): FixedDecimal`
  空集合抛出 `RangeError`。
- `FixedDecimal.max(items: Iterable<DecimalInput>): FixedDecimal`
  空集合抛出 `RangeError`。
- `FixedDecimal.avg(items: Iterable<DecimalInput>, scale = 24, mode = RoundingMode.HALF_UP): FixedDecimal`
  空集合抛出 `RangeError`。

### 算术与舍入

- `add(other: DecimalInput): FixedDecimal`
- `sub(other: DecimalInput): FixedDecimal`
- `mul(other: DecimalInput): FixedDecimal`
- `div(divisor: DecimalInput, scale = 24, mode = RoundingMode.DOWN): FixedDecimal`
  除数为 0 时抛出 `RangeError`。
- `round(scale: number, mode = RoundingMode.HALF_UP): FixedDecimal`
  支持负标度（如 `-1`、`-2`、`-3`）。
- `abs(): FixedDecimal`
- `negate(): FixedDecimal`

### 比较与状态判断

- `compare(other: DecimalInput): -1 | 0 | 1`
- `equals(other: DecimalInput): boolean`
- `gt(other: DecimalInput): boolean`
- `gte(other: DecimalInput): boolean`
- `lt(other: DecimalInput): boolean`
- `lte(other: DecimalInput): boolean`
- `isZero(): boolean`
- `isNegative(): boolean`
- `isPositive(): boolean`

### 格式化与序列化

- `toString(): string`
  返回无科学计数法、无冗余尾部零的标准十进制字符串（如 `"0.5"`、`"100"`、`"0"`）。
- `toFixed(scale = 2, mode = RoundingMode.HALF_UP): string`
  按指定小数位舍入并补齐尾零（当 `scale <= 0` 时返回取整后的标准字符串）。
- `format(options?: FormatOptions): string`
  支持 `{ scale, mode, thousandsSeparator, prefix, suffix }`，负号自动位于货币前缀之前（如 `"-$1,234.50"`）。
- `toNumber(): number`
- `toJSON(): string`
