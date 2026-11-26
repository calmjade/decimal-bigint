---
layout: home

hero:
  name: decimal-bigint
  text: 原生 BigInt 财务级高精度计算库
  tagline: 零运行时依赖 · 不可变定点模型 · 与 Java BigDecimal 逐字对齐 · 100+ 跨语言黄金向量验证
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/getting-started
    - theme: alt
      text: 舍入与 Java 对齐
      link: /guide/rounding-and-java-parity
    - theme: alt
      text: API 参考
      link: /api/fixed-decimal

features:
  - title: 零运行时依赖
    details: 100% 纯净 TypeScript 实现，基于 ES2022 原生 BigInt 整数系数 + 十进制标度存储，不引入任何第三方运行时包。
  - title: Java BigDecimal 逐字同序对齐
    details: 完整支持 HALF_UP、HALF_EVEN、DOWN、UP、CEILING、FLOOR 六种舍入模式，以及负数远离零与负标度（如百元取整 round(-2)）。
  - title: 跨语言黄金向量交叉验证
    details: 内置 JDK 21 java.math.BigDecimal & MathContext.DECIMAL128 生成的 100+ 真实测试向量，每次构建自动校验 100% 一致性。
  - title: 不可变且类型安全
    details: 每次运算均返回冻结的不可变 FixedDecimal 实例，提供链式四则运算、聚合统计与本地化货币格式化能力。
---
