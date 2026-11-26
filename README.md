# decimal-bigint

零依赖原生 `BigInt` 财务级高精度定点计算库，与 Java `java.math.BigDecimal` 逐字同序对齐，并附带 JDK 21 生成的 100+ 跨语言黄金测试向量与 VitePress 中文文档。

## 核心特性

- **零运行时依赖**：`"dependencies": {}`，仅基于 ES2022 原生 `BigInt` 与标准 TypeScript 构建，ESM + CJS + `.d.ts` 双格式输出。
- **Java `BigDecimal` 逐字对齐**：完整实现 `HALF_UP`、`HALF_EVEN`、`DOWN`、`UP`、`CEILING`、`FLOOR` 六种舍入模式，包含**负数远离零**与**负标度取整**（如 `round(-2)` 百元取整）。
- **科学计数法与严格输入校验**：`FixedDecimal.of()` 支持 `"1.23e-4"`、整数、`bigint`、有限 `number` 及 `{ coeff, scale }`，严格拒绝 `NaN` 与 `Infinity`。
- **100+ 跨语言黄金测试向量**：通过 `scripts/GenerateGoldenVectors.java` 调用真实 `java.math.BigDecimal` 与 `MathContext.DECIMAL128` 生成验证集，`vitest` 逐条校验 100% 字符相等。
- **不可变与零科学计数法输出**：所有算术与舍入操作均返回 `Object.freeze` 冻结实例；`toString()` 始终输出标准十进制串，配合 `toFixed()` 与 `format()` 满足财务展示需求。

## 安装

```bash
pnpm add decimal-bigint
```

## 快速示例

```ts
import { FixedDecimal, RoundingMode } from 'decimal-bigint';

// 经典浮点误差消除
FixedDecimal.of('0.1').add('0.2').toString(); // "0.3"
FixedDecimal.of('1.23e-4').toString();        // "0.000123"

// 负标度百元取整（与 Java BigDecimal.setScale(-2, RoundingMode.HALF_UP) 一致）
FixedDecimal.of('149.5').round(-2, RoundingMode.HALF_UP).toString();  // "100"
FixedDecimal.of('-150').round(-2, RoundingMode.HALF_UP).toString();   // "-200"
FixedDecimal.of('250').round(-2, RoundingMode.HALF_EVEN).toString();  // "200"

// 金融公式流水线: a * b / c -> round
const dailyInterest = FixedDecimal.of('10000.00')
  .mul('0.0435')
  .div(365) // 默认 scale = 24, RoundingMode.DOWN
  .round(2, RoundingMode.HALF_UP);

dailyInterest.format({ scale: 2, prefix: '¥' }); // "¥1.19"
```

## Java `BigDecimal` 跨语言验证

运行本地 JDK 21 黄金向量生成器并执行全部单元测试：

```bash
javac scripts/GenerateGoldenVectors.java
java -cp scripts GenerateGoldenVectors
pnpm test
```

`tests/golden.test.ts` 会加载 `tests/golden-vectors.json`，针对正负数六种舍入模式、负标度（`-1` / `-2` / `-3`）、负除数除法、`>128-bit` 超大整数乘除以及 `MathContext.DECIMAL128` 多步金融公式逐条断言与 Java `BigDecimal` 结果完全一致。

## 体积与性能说明

- **零外部包体积**：构建产物仅包含核心 3 个紧凑模块（`types`、`rounding`、`decimal`），无 polyfill 或冗余大数数组分配。
- **V8 原生 BigInt 加速**：加减乘除与取整直接利用引擎底层 `BigInt` 运算，并对 `10^0` ~ `10^36` 常用幂次内置 O(1) 缓存。

## 开发与构建

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm test
pnpm docs:build
```

## License

[MIT](./LICENSE) © 2026 Cao Jie (calmjade)
