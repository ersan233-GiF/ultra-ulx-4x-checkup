# Ultra ULX 源码审计报告

> 生成日期: 2026-07-08 | 目录: `src/` | 总文件: 22 (1 HTML + 7 CSS + 11 JS + 4 JSON)

---

## 一、项目总览

```
src/
├── index.html          ← 主入口 (inline CSS + JS, ~940行)
├── css/
│   ├── animations.css  ← 关键帧 + 动画工具类
│   ├── base.css        ← CSS reset + 自定义属性 + 工具类
│   ├── components.css  ← 按钮/输入/表格/卡片/模态/标签/吐司
│   ├── layout.css      ← App Shell 网格布局
│   └── themes/         ← 三主题 (apple / claude / stripe)
├── js/
│   ├── core.js         ← 全局命名空间 + 事件总线 + DOM助手
│   ├── bridge.js       ← GMod Lua↔HTML 通信层
│   ├── mock-data.js    ← 浏览器开发用模拟数据
│   ├── theme.js        ← 主题热切换引擎
│   ├── app.js          ← 主控制器 (路由/侧边栏/键盘)
│   ├── commands.js     ← 命令模块
│   ├── users.js        ← 用户模块
│   ├── props.js        ← 道具模块
│   ├── bans.js         ← 封禁模块
│   ├── maps.js         ← 地图模块
│   └── settings.js     ← 设置模块
└── mock/               ← JSON 模拟数据 (与 mock-data.js 重复)
```

---

## 二、架构评估

### 🔴 严重问题：双架构冲突

项目存在**两套互不兼容的 UI 架构**：

| 层级 | 架构 A (index.html) | 架构 B (js/* + css/*) |
|------|---------------------|----------------------|
| 布局方式 | 绝对定位 `#wrap` 1440×900 | CSS Grid `#app` 响应式 |
| 侧边栏 | `#lside` + 内联按钮 | `.app-sidebar` + JS 动态渲染 |
| 面板系统 | `.panel` 上滑动画 | 模块路由 + 内容区替换 |
| 导航逻辑 | 内联 `<script>` IIFE | `app.js` 模块注册机制 |
| 主题 | 硬编码色值 | CSS 变量 + `data-theme` |
| 状态 | 当前**正在使用** | **未被使用** (CSS/JS 加载但 DOM 不存在) |

**结论**: `index.html` 是实际运行的主界面，`src/css/` 和 `src/js/` 中的模块化框架（app.js, layout.css 等）虽然代码量更大但**完全未被 index.html 使用**。两套系统并行存在，增加了维护负担和混淆风险。

---

## 三、index.html 详细分析 (~940 行)

### 3.1 结构概览

| 部分 | 行数 | 内容 |
|------|------|------|
| CSS 内联 | 1-280 | 全局样式 + 各面板样式 |
| HTML 结构 | 280-420 | 主框架 + 5 个面板 |
| JS 内联 | 420-940 | 面板切换 + 动画 + 交互逻辑 |

### 3.2 CSS 区块

| 选择器 | 用途 | 状态 |
|--------|------|------|
| `#wrap` | 主容器 1440×900，缩放适配 | ✅ |
| `#topbar` | 顶栏 Ultra ULX + 主页/关闭按钮 | ✅ |
| `#lside` | 侧边栏背景 (744→608px 变形) | ✅ |
| `#ucard` | 用户卡片 (808→672px 上浮) | ✅ |
| `.panel` | 统一面板基类 (1168×744, 上滑) | ✅ |
| `#prop-panel` | 道具面板 (7步动画) | ✅ |
| `#cmd-panel` | 命令面板 (3列布局) | ✅ |
| `#user-panel` | 用户面板 (day 20-22) | ✅ |
| `.sort-btn` | 排序按钮 (跷跷板渐变) | ✅ |
| `#set-panel` | 设置面板 (7步动画) | ✅ |

### 3.3 JS 区块 - 核心函数

| 函数 | 用途 | 行数 |
|------|------|------|
| `fit()` | 缩放适配窗口 | 2 |
| `closeAllPanels()` | 统一关闭所有面板 + 重置状态 | ~60 |
| `openPropPanel()` | 道具面板 7步动画 | ~50 |
| `openUserPanel()` | 用户面板 3日动画 | ~40 |
| `openSetPanel()` | 设置面板 7步动画 (uset 触发) | ~50 |
| Sort buttons | 三段循环 + 跷跷板渐变 | ~20 |
| Team dropdown | `<无>` 选择器 | ~15 |

### 3.4 面板状态机

| 面板 | 默认 | 打开方式 | 动画 |
|------|------|---------|------|
| Welcome | 可见 | 主页按钮 | - |
| cmd-panel | hidden | `.open` → `top:7.5px` | slide-up 0.35s |
| prop-panel | `display:none` | `openPropPanel()` | scale + menu drop + tabs slide |
| user-panel | `display:none` | `openUserPanel()` | scale + sidebar slide + main reveal |
| ban-panel | hidden | `.open` → `top:7.5px` | slide-up |
| map-panel | hidden | `.open` → `top:7.5px` | slide-up |
| set-panel | `display:none` | `openSetPanel()` | scale + menu drop + tabs slide |

---

## 四、CSS 文件评估

### 4.1 animations.css — ✅ 良好

- 仅 GPU 合成属性 (`transform`/`opacity`)
- 支持 `prefers-reduced-motion`
- ⚠️ `color-mix()` 在 Chromium <111 不可用

### 4.2 base.css — ✅ 良好

- 完整的 8 级间距尺度
- 9 级流体排版 (clamp)
- ⚠️ `--font-body`/`--font-display` 仅由主题文件定义，无回退

### 4.3 components.css — ⚠️ 需修复

- 完整组件库 (按钮/输入/表格/模态/标签/吐司)
- ⚠️ 大量 `color-mix()` — GMod CEF 不兼容
- ⚠️ `.tab-item` 缺少 `.is-active` 样式

### 4.4 layout.css — 🔴 与 index.html 不兼容

- 定义 CSS Grid `#app` 布局
- `index.html` 使用绝对定位 `#wrap`
- 两套布局系统互不兼容

### 4.5 主题文件 — ⚠️ 未生效

- 三主题 (apple/claude/stripe) 颜色 token 完整
- 但选择器基于 `.app-*` 类名，与 `index.html` 的 `#id` 选择器不匹配
- 主题切换 JS (`theme.js`) 设置 `data-theme` 在 `<html>` 上，但 CSS 选择器无法命中 `index.html` 的元素

---

## 五、JS 文件评估

### 5.1 core.js — ✅ 基础良好

- `ULX` 命名空间 + pub/sub + DOM 工具
- ⚠️ `ULX.config.debug` 未定义 → 所有 `ULX.log()` 静默

### 5.2 bridge.js — ✅ 正确

- GMod CEF 桥接层，mock 回退
- ⚠️ 无重连逻辑

### 5.3 mock-data.js — ⚠️ 数据重复

- 与 `mock/*.json` 完全重复
- JSON 文件未被任何代码引用（死文件）

### 5.4 theme.js — ⚠️ 不兼容当前 HTML

- 主题切换逻辑正确但 CSS 选择器不匹配

### 5.5 app.js — 🔴 与 index.html 并行

- 完整的模块路由 + 侧边栏/顶栏/状态栏动态渲染
- 但 `index.html` 的内联 JS 实现了完全独立的面板切换
- `app.js` 注册的 6 个模块 (commands/users/props/bans/maps/settings) 在 `index.html` 中**从未被调用**

### 5.6 业务模块 — ✅ 逻辑完整但未集成

| 模块 | 功能 | 状态 |
|------|------|------|
| commands.js | 18条命令，5分类，搜索，执行弹窗 | 未集成 |
| users.js | 8名玩家，快捷操作，权限组 | 未集成 |
| props.js | 5分类，三级层叠面板 | 未集成 |
| bans.js | 5条封禁，筛选，添加/解除 | 未集成 |
| maps.js | 8张地图，搜索，切换 | 未集成 |
| settings.js | 3子标签，表单控件 | 🔴 save 发送空对象 |

---

## 六、数据重复

| 数据 | mock-data.js | JSON 文件 | 使用方 |
|------|:---:|:---:|--------|
| 玩家列表 | ✅ | `players.json` | users.js |
| 命令列表 | ✅ | `commands.json` | commands.js |
| 道具列表 | ✅ | `spawnlist.json` | props.js |
| 封禁列表 | ✅ | `bans.json` | bans.js |

**建议**: 删除 `mock/*.json`，仅保留 `mock-data.js`。

---

## 七、兼容性风险

| 特性 | Chromium 支持 | GMod CEF (~85) | 风险 |
|------|:---:|:---:|------|
| `color-mix()` | 111+ | ❌ | 多处使用 |
| `clamp()` | 79+ | ✅ | 安全 |
| CSS Grid | 57+ | ✅ | 安全 |
| `prefers-reduced-motion` | 74+ | ✅ | 安全 |
| `inset` | 87+ | ⚠️ | 边界 |
| `transition:background` (渐变) | ❌ | ❌ | 已用伪元素规避 |

---

## 八、已实现 vs 未实现

### ✅ 已在 index.html 中实现

- [x] 主框架 (wrap/topbar/sidebar/content/statusbar)
- [x] 用户卡片展开/收起 (dey 1-2)
- [x] 命令面板 (3列布局)
- [x] 道具面板 (7步动画 + 标签 + Half-Life 2 展开)
- [x] 用户面板 (day 20-22 完整动画)
- [x] 排序按钮 (跷跷板渐变 3态)
- [x] 团队下拉选择器
- [x] 设置面板 (7步动画 + 3子标签)
- [x] 面板切换互斥 (openToken 竞态防护)
- [x] 用户面板交互记忆 (userMemory)

### ❌ 未集成到 index.html

- [ ] 命令面板业务逻辑 (commands.js mock 数据)
- [ ] 用户面板业务逻辑 (users.js 操作)
- [ ] 道具面板业务逻辑 (props.js 三级面板)
- [ ] 封禁面板业务逻辑 (bans.js 列表)
- [ ] 地图面板业务逻辑 (maps.js 网格)
- [ ] 设置面板保存逻辑 (settings.js 读表单)
- [ ] 主题热切换 (theme.js CSS 选择器不匹配)
- [ ] 键盘快捷键 (Ctrl+K, Escape)

---

## 九、建议优先级

| 优先级 | 行动 | 影响 |
|:---:|------|------|
| 🔴 P0 | 决定保留哪套架构 (index.html 内联 vs js/css 模块) | 消除双轨维护 |
| 🔴 P0 | 若保留 index.html: 删除未使用的 js/css 文件或重构适配 | 减少混淆 |
| 🟡 P1 | 删除 `mock/*.json` (与 mock-data.js 重复) | 清理死文件 |
| 🟡 P1 | 将 index.html 内联 CSS 中的硬编码色值迁移到 DESIGN.md token | 主题化基础 |
| 🟡 P1 | 修复 `color-mix()` 为静态色值 (GMod CEF 兼容) | 避免渲染异常 |
| 🟢 P2 | 分离 index.html 为独立 CSS/JS 文件 | 可维护性 |
| 🟢 P2 | 集成业务模块 (commands/users/props 等) | 功能完整 |
| 🟢 P2 | 修复 settings.js save 发送空对象 | 设置持久化 |

---

## 十、文件清单

| # | 文件 | 行数 | 状态 |
|---|------|:---:|------|
| 1 | `index.html` | ~940 | 🔴 主战场，与模块框架脱节 |
| 2 | `css/animations.css` | ~168 | ✅ |
| 3 | `css/base.css` | ~160 | ⚠️ 字体回退缺失 |
| 4 | `css/components.css` | ~430 | ⚠️ color-mix 兼容性 |
| 5 | `css/layout.css` | ~210 | 🔴 与 index.html 不兼容 |
| 6 | `css/themes/apple.css` | ~55 | ⚠️ 选择器不匹配 |
| 7 | `css/themes/claude.css` | ~75 | ⚠️ 选择器不匹配 |
| 8 | `css/themes/stripe.css` | ~70 | ⚠️ 选择器不匹配 |
| 9 | `js/core.js` | ~140 | ⚠️ debug flag 未定义 |
| 10 | `js/bridge.js` | ~100 | ✅ |
| 11 | `js/mock-data.js` | ~130 | ⚠️ 与 JSON 重复 |
| 12 | `js/theme.js` | ~120 | ⚠️ 选择器不匹配 |
| 13 | `js/app.js` | ~330 | 🔴 未被 index.html 使用 |
| 14 | `js/commands.js` | ~170 | ✅ 逻辑完整，未集成 |
| 15 | `js/users.js` | ~155 | ✅ 逻辑完整，未集成 |
| 16 | `js/props.js` | ~240 | ⚠️ 道具双重渲染 |
| 17 | `js/bans.js` | ~155 | ⚠️ 解除后数据未更新 |
| 18 | `js/maps.js` | ~125 | ⚠️ 地图硬编码 |
| 19 | `js/settings.js` | ~230 | 🔴 save 发送空对象 |
| 20 | `mock/bans.json` | - | 🗑 重复数据 |
| 21 | `mock/commands.json` | - | 🗑 重复数据 |
| 22 | `mock/players.json` | - | 🗑 重复数据 |
| 23 | `mock/spawnlist.json` | - | 🗑 重复数据 |
