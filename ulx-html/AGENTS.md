# AGENTS.md — DESIGN.md 设计系统使用指南

本文件帮助 AI 编程助手（Copilot、Claude Code、Codex 等）在构建 UI 时有效使用 DESIGN.md 设计系统。

---

## 什么是 DESIGN.md

**DESIGN.md** 由 [Google Stitch](https://stitch.withgoogle.com/docs/design-md/overview/) 提出。一份纯文本设计系统文档，AI agent 读取后即可生成视觉一致的 UI — 无需 Figma 导出、无需 JSON schema、无需特殊工具。

只需将 markdown 文件放入项目根目录，任何 AI 编程助手都能立刻理解 UI 应该长什么样。

| 文件 | 谁来读 | 定义什么 |
|------|--------|----------|
| `AGENTS.md` | 编程 agent | 如何构建项目 |
| `DESIGN.md` | 设计 agent | 项目的外观和感觉 |

---

## DESIGN.md 文件格式

每个 DESIGN.md 包含两部分：

### 1. YAML 前页（机器可读 Token）

```yaml
---
version: alpha
name: 设计分析名称
description: 设计语言概述

colors:
  primary: "#hex"
  ink: "#hex"
  canvas: "#hex"
  # ... 15-25 个语义颜色 token

typography:
  display-xxl:
    fontFamily: "主字体, 回退字体, 类型"
    fontSize: 56px
    fontWeight: 300
    lineHeight: 1.03
    letterSpacing: -1.4px
  # ... 10-15 个排版层级

rounded:
  xs: 4px
  sm: 6px
  # ... 5-6 个圆角 token

spacing:
  xs: 4px
  sm: 8px
  # ... 6-8 个间距 token

components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.pill}"
    padding: 8px 16px
  # ... 可复用组件 token
---
```

### 2. Markdown 正文（人类可读的设计叙事）
用散文描述设计哲学、颜色使用规则、字体气质、关键特征。包含来源页面引用。

---

## 如何使用 DESIGN.md

### 快速上手
```
1. 选择一份与目标审美匹配的 DESIGN.md
2. 复制到项目根目录，命名为 DESIGN.md
3. 告诉 agent："帮我做一个像 {公司名} 风格的页面"
4. Agent 读取 DESIGN.md 后使用 token 生成一致的 UI
```

### Token 引用语法
组件定义中使用 `{colors.primary}` 引用颜色 token，`{typography.button-md}` 引用排版 token。生成 UI 时需要解析为实际值。

---

## AI Agent 行为准则

构建 UI 时：

1. **首先检查项目根目录**是否有 DESIGN.md — 作为权威设计源
2. **如果不存在 DESIGN.md**，建议用户从 awesome-design-md 集合中选取
3. **解析所有 token 引用**再生成代码：`{colors.primary}` → 实际 hex 值
4. **统一使用排版层级** — 严格遵守字体大小、粗细、行高
5. **使用语义颜色 token** — `{colors.ink}` 正文、`{colors.muted}` 次要文字、`{colors.hairline}` 边框
6. **遵循设计叙事** — Markdown 正文中的"禁止"规则至关重要（如"Ruby 绝不用作按钮色"）
7. **匹配圆角 token** — 不要在同类元素上混用 `pill` (9999px) 和 `sm` (6px)
8. **统一间距尺度** — `spacing` token 定义了允许的 gap/padding 值

### 反模式
- ❌ 用原始 hex 值代替 token 引用
- ❌ 混用不同 DESIGN.md 的排版层级
- ❌ 只看 token 忽略设计叙事
- ❌ 在定义好的间距尺度之外创建新值
- ❌ 颜色用错语义角色（如用 `error` 红色做 CTA 按钮）

---

## 完整 DESIGN.md 收藏索引（73 份）

| 类别 | 公司/产品 |
|------|-----------|
| AI & LLM | Claude, Cohere, ElevenLabs, Minimax, Mistral AI, Ollama, OpenCode AI, Replicate, Runway, Together AI, VoltAgent, x.ai |
| 设计工具 | Figma, Framer, Webflow, Miro |
| 开发者工具 | Vercel, Supabase, Raycast, Warp, Linear, Lovable, Cursor, Expo, Sanity, Sentry, Resend, Composio, Zapier, PostHog, HashiCorp, ClickHouse |
| 社交/消费 | Airbnb, Pinterest, Notion, Slack, Spotify, The Verge, Wired |
| 金融/加密 | Stripe, Coinbase, Revolut, Wise, Kraken, Binance, Mastercard, Intercom |
| 企业服务 | Shopify, MongoDB, Airtable, Cal, Clay |
| 汽车 | Tesla, Ferrari, Lamborghini, BMW, BMW-M, Bugatti, Renault |
| 硬件/科技 | Apple, NVIDIA, Meta, IBM, Dell (1996), HP, PlayStation, Nintendo (2001), Vodafone |
| 奢侈品/零售 | Nike, Starbucks, Superhuman, Uber, Space Exploration (SpaceX) |
| 设计参考 | Mintlify, together.ai |
