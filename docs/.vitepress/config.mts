import { defineConfig } from 'vitepress';

export default defineConfig({
  lang: 'zh-CN',
  title: 'decimal-bigint',
  description: '零依赖原生 BigInt 财务级高精度定点计算库，与 Java BigDecimal 逐字同序对齐',
  base: process.env.DOCS_BASE_PATH || '/',
  themeConfig: {
    nav: [
      { text: '快速开始', link: '/guide/getting-started' },
      { text: '舍入与 Java 对齐', link: '/guide/rounding-and-java-parity' },
      { text: 'API 参考', link: '/api/fixed-decimal' },
    ],
    sidebar: [
      {
        text: '使用指南',
        items: [
          { text: '快速开始', link: '/guide/getting-started' },
          { text: '为什么不能用 Number', link: '/guide/why-not-number' },
          { text: '舍入模式与 Java 对齐', link: '/guide/rounding-and-java-parity' },
        ],
      },
      {
        text: 'API 参考',
        items: [
          { text: 'FixedDecimal & RoundingMode', link: '/api/fixed-decimal' },
        ],
      },
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/calmjade/decimal-bigint' },
    ],
    outline: {
      level: [2, 3],
      label: '本页目录',
    },
    docFooter: {
      prev: '上一页',
      next: '下一页',
    },
    footer: {
      message: '基于 MIT 协议开源',
      copyright: 'Copyright © 2026 Cao Jie (calmjade)',
    },
  },
});
