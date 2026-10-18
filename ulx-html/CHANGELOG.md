# 改动报告 (CHANGELOG)

## [0.3.0-modules] — 2026-07-06

### 新增
- **`src/js/mock-data.js`** — 内联模拟数据 (file:// 兼容，无需 fetch)
- **`src/js/commands.js`** — 命令模块：分类标签 + 实时搜索 + 命令表格 + 执行弹窗 (mock)
- **`src/js/users.js`** — 用户模块：玩家列表 + 快捷操作 (踢/禁/封/冻结等) + 权限组管理
- **`src/js/props.js`** — 道具模块：三级层叠面板 (武器/实体/NPC/工具/载具 → 包列表 → 道具 → 操作面板)
- **`src/js/bans.js`** — 封禁模块：封禁列表 + 筛选 (全部/活跃/已过期) + 添加封禁弹窗 + 解除封禁
- **`src/js/settings.js`** — 设置模块：服务端/客户端(xgui+通用)/沙盒 三个子标签页
- **`src/js/app.js`** — 模态弹窗系统 (modal:open 事件支持) + 注册队列修复

### 修复
- 修复 `_currentModule` 初始值导致首次渲染被跳过的 Bug
- 修复模块注册在 app.js 之前加载导致的 `registerModule` 不存在问题 (改用延迟队列)
- 修复 `fetch()` 在 `file://` 协议下 CORS 报错 (改用内联 mock 数据)

### 已验证 (浏览器)
- ✅ 命令模块：18 条命令，5 分类，搜索过滤正常
- ✅ 用户模块：8 名玩家列表，权限组标签，操作按钮
- ✅ 道具模块：5 分类标签，来源包列表，三级层叠交互
- ✅ 封禁模块：5 条记录，活跃/已过期筛选，添加封禁表单
- ✅ 设置模块：服务端/客户端/沙盒三个子标签，表单控件齐全

## [0.2.0-foundation] — 2026-07-06

### 新增
- **`DESIGN.md`** — 三主题完整设计 token 定义 (YAML 前页 + Markdown 设计叙事)
- **`src/css/base.css`** — CSS 自定义属性体系 + reset + 流体排版 + 响应式缩放
- **`src/css/themes/stripe.css`** — Stripe 暗色主题 (默认)
- **`src/css/themes/apple.css`** — Apple 白色主题
- **`src/css/themes/claude.css`** — Claude 奶油主题
- **`src/css/layout.css`** — App Shell 布局 (侧边栏 + topbar + content + statusbar)
- **`src/css/components.css`** — 完整组件库 (按钮/输入/表格/卡片/模态/标签/吐司/切换)
- **`src/css/animations.css`** — 关键帧 + 动画工具类 (仅 GPU 合成属性)
- **`src/js/core.js`** — 事件总线 Pub/Sub + 响应式引擎 + DOM 助手 + RAF/Idle 调度
- **`src/js/bridge.js`** — GMod Lua↔HTML 通信层 (自动检测 + mock 模式)
- **`src/js/theme.js`** — 主题引擎 (CSS 变量热切换 + 动画强度控制 + localStorage 持久化)
- **`src/js/app.js`** — 主控制器 (模块路由 + 键盘快捷键 + 生命周期管理)
- **`src/index.html`** — 主入口 (语义化 HTML + 无障碍 ARIA 标注)
- **`src/mock/players.json`** — 模拟玩家数据 (8 条)
- **`src/mock/commands.json`** — 模拟命令数据 (18 条命令，5 个分类)
- **`src/mock/spawnlist.json`** — 模拟道具数据 (武器/实体/NPC/工具/载具，含包分组)
- **`src/mock/bans.json`** — 模拟封禁数据 (5 条记录)

### 技术决策
| 决策 | 结论 |
|------|------|
| 主题热切换 | `data-theme` 属性 + CSS 变量重映射，400ms 平滑过渡，纯 CSS 零 JS |
| 响应式方案 | `clamp()` 流体值 + `--viewport-scale` 全局缩放 + 5 级断点 + 200ms 防抖 resize |
| 动画性能 | 仅 `transform`/`opacity` 动画 (GPU 合成) + `will-change` 按需挂载 + `prefers-reduced-motion` |
| 动画强度 | xgui 三级可控 (关闭/简洁/完整) — 通过 CSS 变量 `--duration-*` 实现 |
| 间距尺度 | 基础 4px: 2, 4, 8, 12, 16, 24, 32, 48 — 不在尺度外创建新值 |
| 字体 | 全 `clamp()` 流体，系统字体优先，无外部 CDN 依赖 |
| 无障碍 | ARIA roles/labels + focus-visible 焦点环 + `prefers-reduced-motion` + 语义化 HTML |

### 设计参考溯源
| ultra ulx 采用 | 来源 | 为什么适合 |
|---------------|------|-----------|
| 暗色表面 + 色块分层 (不用阴影) | Claude | GMod 管理员需要长时间盯面板，暗底护眼 |
| 单 CTA 每区 + pill 按钮 + tabular-nums | Stripe | 数据密集表格需要等宽数字对齐 |
| 单一强调色 + scale(0.97) 按下 + 毛玻璃 topbar | Apple | 游戏内 UI 需要克制的颜色和精准微交互 |
| 三级动画强度 | 自研 | GMod CEF 性能有限，用户应能完全关闭动画 |
