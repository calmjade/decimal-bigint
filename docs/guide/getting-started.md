# 快速开始

`decimal-bigint` 是一个面向财务、清算、计费和电商金额场景的零依赖定点数计算库。它使用原生 `BigInt` 存储整数系数（`coeff`）与十进制标度（`scale`），彻底消除 IEEE-754 二进制浮点误差。

## 安装

::: code-group

```bash [pnpm]
pnpm add decimal-bigint
```

```bash [npm]
npm install decimal-bigint
```

```bash [yarn]
yarn add decimal-bigint
```

:::

> 运行环境要求：Node.js `>= 20.0.0` 或支持 ES2022 `BigInt` 的现代浏览器。

## 基础用法

```ts
import { FixedDecimal, RoundingMode } from 'decimal-bigint';

// 1. 构造：支持字符串、科学计数法、数字、bigint 或 FixedDecimal
const price = FixedDecimal.of('19.95');
const qty = FixedDecimal.of(3);
const taxRate = FixedDecimal.of('1.23e-2'); // 0.0123

// 2. 精确四则运算（不可变，链式调用）
const subtotal = price.mul(qty); // 59.85
const tax = subtotal.mul(taxRate).round(2, RoundingMode.HALF_UP); // 0.74
const total = subtotal.add(tax); // 60.59

console.log(total.toString()); // "60.59"
console.log(total.toFixed(2)); // "60.59"
console.log(total.format({ scale: 2, prefix: '¥' })); // "¥60.59"
```

## 金融公式流水线

计算利息、汇率折算或费率分摊时，推荐在中间除法步骤保留高精度（默认 `scale = 24, RoundingMode.DOWN`），仅在最终落账时执行一次舍入：

```ts
const principal = FixedDecimal.of('10000.00');
const apr = FixedDecimal.of('0.0435');

// 等价于 Java: principal.multiply(apr).divide(365, DECIMAL128).setScale(2, HALF_UP)
const dailyInterest = principal
  .mul(apr)
  .div(365) // 默认保留 24 位小数，DOWN 截断
  .round(2, RoundingMode.HALF_UP);

console.log(dailyInterest.toFixed(2)); // "1.19"
```

## 聚合计算

```ts
const amounts = ['10.10', '20.20', '30.30'];

FixedDecimal.sum(amounts).toString(); // "60.6"
FixedDecimal.min(amounts).toString(); // "10.1"
FixedDecimal.max(amounts).toString(); // "30.3"
FixedDecimal.avg(amounts, 2, RoundingMode.HALF_UP).toString(); // "20.2"
```
