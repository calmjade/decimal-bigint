# 舍入模式与 Java BigDecimal 对齐

前后端协作中最隐蔽的 Bug 往往不是四则运算，而是**负数舍入**与**负标度取整**规则的不一致。`decimal-bigint` 在设计上严格对齐 `java.math.RoundingMode`。

## 六种舍入模式语义

| 模式 | 含义 | `1.5` | `-1.5` | `2.5` | `-2.5` |
| --- | --- | --- | --- | --- | --- |
| `HALF_UP` | 四舍五入（平局远离零） | `2` | `-2` | `3` | `-3` |
| `HALF_EVEN` | 银行家舍入（平局向偶数靠拢） | `2` | `-2` | `2` | `-2` |
| `DOWN` | 向零截断 | `1` | `-1` | `2` | `-2` |
| `UP` | 远离零进位 | `2` | `-2` | `3` | `-3` |
| `CEILING` | 向正无穷方向舍入 | `2` | `-1` | `3` | `-2` |
| `FLOOR` | 向负无穷方向舍入 | `1` | `-2` | `2` | `-3` |

> [!IMPORTANT]
> JavaScript 内置的 `Math.round(-1.5)` 返回 `-1`（向正无穷方向），而 Java `BigDecimal.HALF_UP` 对 `-1.5` 返回 `-2`（远离零）。`FixedDecimal` 严格遵循 Java 语义。

## 负标度取整（Negative Scale）

`round(scale, mode)` 与 `div(divisor, scale, mode)` 均支持负数 `scale`，常用于按十、百、千位取整（如大宗商品整百计价或税务取整）：

```ts
import { FixedDecimal, RoundingMode } from 'decimal-bigint';

FixedDecimal.of('149.5').round(-2, RoundingMode.HALF_UP).toString();  // "100"
FixedDecimal.of('150').round(-2, RoundingMode.HALF_UP).toString();    // "200"
FixedDecimal.of('-150').round(-2, RoundingMode.HALF_UP).toString();   // "-200"
FixedDecimal.of('250').round(-2, RoundingMode.HALF_EVEN).toString();  // "200"
FixedDecimal.of('350').round(-2, RoundingMode.HALF_EVEN).toString();  // "400"
```

## 跨语言黄金向量验证

项目仓库中的 [scripts/GenerateGoldenVectors.java](https://github.com/calmjade/decimal-bigint/blob/main/scripts/GenerateGoldenVectors.java) 使用 JDK 21 的 `java.math.BigDecimal` 与 `MathContext.DECIMAL128` 直接生成超过 100 组测试向量，涵盖：

- 正负数在 6 种舍入模式下的 `.995` / `.5` / `.001` 边界值
- 负标度（`-1`、`-2`、`-3`）整数与小数取整
- 负除数与高标度除法
- `a * b / c` 连续金融流水线运算

`tests/golden.test.ts` 在每次测试运行时断言 `FixedDecimal` 输出与 Java `BigDecimal` 逐字符完全相等。
