# Ultra ULX — UI 框架结构图

> 版本: v0.1.0-draft | 状态: 布局草案 | 最后更新: 2026-07-06
>
> 本文件是唯一权威的框架结构源。每次改动需同步更新本文档。

---

## 一、设计系统

### 1.1 三主题体系

| 主题 ID | 名称 | 参考源 | 主色调 | 画布色 | 字体 |
|---------|------|--------|--------|--------|------|
| `apple` | 经典白色 | Apple | `#0066cc` Action Blue | `#ffffff` | SF Pro Display |
| `stripe` | 经典黑色 | Stripe | `#533afd` Electric Indigo | `#0d253d` Deep Navy | Sohne (300 weight) |
| `claude` | 经典奶油 | Claude (Anthropic) | `#cc785c` Warm Coral | `#faf9f5` Cream | Copernicus (serif display) |

### 1.2 主题 Token 结构

```css
/* 所有主题共享相同的 CSS 变量名，值由主题切换 */
:root {
  --color-primary: ...;
  --color-ink: ...;
  --color-canvas: ...;
  --color-surface: ...;
  --color-surface-elevated: ...;
  --color-muted: ...;
  --color-hairline: ...;
  --color-accent: ...;
  --color-error: ...;
  --color-success: ...;
  --font-display: ...;
  --font-body: ...;
  --font-mono: ...;
  --radius-sm: ...;
  --radius-md: ...;
  --radius-lg: ...;
  --radius-pill: ...;
  --spacing-xs: ...;
  --spacing-sm: ...;
  --spacing-md: ...;
  --spacing-lg: ...;
  --spacing-xl: ...;
  --transition-fast: ...;
  --transition-normal: ...;
}
```

### 1.3 设计原则 (Claude Code 反 Slop 哲学)

- ❌ 禁用 Inter / Roboto / Arial / Space Grotesk（AI 过度使用）
- ❌ 禁用紫色渐变（AI 套路色）
- ✅ 大胆排版 — 非对称布局，杂志式信息层级
- ✅ 有意图的动画 — 仅在有影响力处使用，不滥用
- ✅ 精挑细选的配色 — 每个颜色有语义角色
- ✅ `{colors.xxx}` token 引用，不用裸 hex

---

## 二、窗口架构

```
┌──────────────────────────────────────────────────────────────────┐
│  #app-container                         1920×1080 (响应式下限 1366×768) │
│  ┌──────────┬───────────────────────────────────────────────────┐│
│  │          │  #topbar                 高度 48px                 ││
│  │          │  ┌───────────────────────────────────────────────┐││
│  │          │  │ 模块标题 │ [Ctrl+K 搜索...]        [主题] [×] │││
│  │  #sidebar│  └───────────────────────────────────────────────┘││
│  │          ├───────────────────────────────────────────────────┤│
│  │  命令    │                                                   ││
│  │  用户    │                                                   ││
│  │  道具    │              #content-area                        ││
│  │  封禁    │          (模块内容动态切换)                        ││
│  │  设置    │                                                   ││
│  │          │                                                   ││
│  │          │                                                   ││
│  │          │                                                   ││
│  │          │                                                   ││
│  │  240px   │                                                   ││
│  └──────────┴───────────────────────────────────────────────────┘│
│  #statusbar                          高度 28px                   │
└──────────────────────────────────────────────────────────────────┘
```

- **Sidebar**: 240px 宽，可折叠（→ 48px 仅图标）
- **Topbar**: 48px — 模块标题 + 搜索入口 + 主题切换 + 关闭
- **Content**: 剩余空间，模块内容动态渲染
- **Statusbar**: 28px — 服务器信息 / FPS / 玩家数

---

## 三、模块树

```
Ultra ULX
│
├── 📁 命令 (commands)
│   ├── 分类筛选 (管理/娱乐/工具/沙盒/自定义)
│   ├── 搜索框 (实时过滤)
│   ├── 命令列表 (名称 + 描述 + 权限等级)
│   └── 命令执行面板 (参数输入 → 玩家选择 → 执行)
│
├── 📁 用户 (users)
│   ├── 玩家列表 (头像/名称/SteamID/在线时长/权限组)
│   ├── 用户操作 (踢/禁/封/传送/冻结/查看信息)
│   ├── 权限组管理 (添加/移除/修改组)
│   └── 权限继承可视化 (树状图)
│
├── 📁 道具 (props)
│   ├── 顶部分类标签 [武器] [实体] [NPC] [工具] [载具]
│   ├── 左侧来源包列表 (按 addon 分组，可折叠)
│   │   └── 例如: l4d2 / 半条命 / 沙盒 / ...
│   ├── 中间道具列表 (图标 + 名称 + 描述)
│   └── 右侧操作面板 (层叠递出)
│       ├── 目标玩家选择器
│       ├── 数量调整
│       ├── 生成方式 (生成/装备/放到背包)
│       └── [确认生成] 按钮
│
├── 📁 封禁 (bans)
│   ├── 封禁列表 (SteamID / 名称 / 原因 / 时长 / 操作者)
│   ├── 搜索/筛选 (活跃封禁 / 已过期 / 永久)
│   ├── 添加封禁 (玩家选择 → 原因模板 → 时长)
│   └── 封禁详情 (历史记录 / 证据 / 备注)
│
└── 📁 设置 (settings)
    ├── 🗂 服务端 (server)
    │   ├── 服务器名称 / 密码 / 最大玩家
    │   ├── 游戏参数 (重力/速度/伤害倍率)
    │   └── 网络参数 (Tickrate / 上传速率)
    │
    ├── 🗂 客户端 (client)
    │   ├── 🎨 xgui 设置
    │   │   ├── 主题选择 (apple / stripe / claude)
    │   │   ├── 面板颜色自定义 (预览实时生效)
    │   │   ├── 字体大小 (小/中/大)
    │   │   ├── 动画效果 (关闭/简洁/完整)
    │   │   ├── 窗口大小 (默认 / 全屏)
    │   │   └── 侧边栏位置 (左/右)
    │   │
    │   └── ⚙ 通用设置
    │       ├── 点击界面外关闭 (开/关)
    │       ├── 语言选择 (zh-CN / en / ...)
    │       ├── 声音反馈 (开/关 + 音量)
    │       ├── 确认对话框 (开/关)
    │       └── 操作记录保留天数
    │
    └── 🗂 沙盒 (sandbox)
        ├── 道具保护 (开/关)
        ├── NPC 数量限制
        └── 载具生成限制
```

---

## 四、道具模块 — 三级层叠面板（详细交互）

```
┌──────────────────────────────────────────────────────────────────┐
│  [武器]  [实体]  [NPC]  [工具]  [载具]          🔍 搜索道具...   │
├──────────────┬──────────────────────┬────────────────────────────┤
│ 来源包       │ 选中包 → 道具列表     │ 选中道具 → 操作面板         │
│              │                      │                            │
│ l4d2      ▼  │ ┌────────────────┐   │  目标玩家:                 │
│   hunter     │ │ 🖼 hunter      │   │  ┌──────────────────────┐  │
│   boomer     │ │   L4D2 Hunter  │   │  │ 🔍 搜索玩家...        │  │
│   smoker     │ ├────────────────┤   │  │ 👤 Player1      [✓]  │  │
│ 半条命    ▼  │ │ 🖼 boomer      │   │  │ 👤 Player2            │  │
│   zombie     │ │   L4D2 Boomer  │   │  │ 👤 Player3            │  │
│   headcrab   │ ├────────────────┤   │  └──────────────────────┘  │
│ 沙盒      ▼  │ │ 🖼 smoker      │   │                            │
│   citizen    │ │   L4D2 Smoker  │   │  数量:    [1      ]  [-]  │
│   zombie     │ └────────────────┘   │  模式:    ○ 生成  ○ 装备   │
│              │                      │                            │
│              │                      │        [确认生成]          │
└──────────────┴──────────────────────┴────────────────────────────┘
```

**交互规则**:
1. 顶部标签切换 → 重置左侧包列表 + 清空中右面板
2. 左侧点击包名 → 展开/折叠；点击子项 → 中间加载道具列表
3. 中间点击道具 → 右侧滑入操作面板（从右向左 slide）
4. 操作面板内选择玩家 → 确认生成 → `gmod.Send("spawn_prop", {...})`
5. 支持面包屑导航: `道具 > 实体 > l4d2 > hunter`

---

## 五、动效设计规范

| 动效 | 触发时机 | 时长 | 缓动 | 说明 |
|------|---------|------|------|------|
| 侧边栏折叠 | 点击折叠按钮 | 250ms | `cubic-bezier(0.4,0,0.2,1)` | 宽度过渡 + 图标旋转 |
| 模块切换 | 点击侧边栏项 | 200ms | `ease-out` | 内容区淡入淡出 |
| 操作面板滑入 | 道具选中 | 300ms | `cubic-bezier(0.22,1,0.36,1)` | 从右向左 slide + 轻微 overshoot |
| 包列表展开 | 点击包名 | 200ms | `ease-out` | 高度过渡 + 箭头旋转 |
| 搜索聚焦 | 搜索框获焦 | 150ms | `ease` | 边框色过渡 + 微缩放 1.01 |
| 悬停反馈 | 卡片/按钮 hover | 150ms | `ease` | 背景色过渡 + translateY(-2px) |
| 确认按钮 | 悬停/按下 | 100ms | `ease` | 背景色 + scale(0.98) |
| 弹窗出现 | 模态/确认框 | 200ms | `cubic-bezier(0.34,1.56,0.64,1)` | 缩放 + 淡入，弹性收尾 |
| 主题切换 | xgui 选择新主题 | 400ms | `ease-in-out` | CSS 变量过渡，全局色相渐变 |

**动效强度等级**（xgui 设置中可选）:
- `关闭`: 无动画，即时响应
- `简洁`: 仅 fade/opacity 过渡，无位移动效
- `完整`: 全部动效启用

---

## 六、文件结构

```
html布局设计草案/
├── FRAMEWORK.md                    ← 本文件 — 框架结构图（唯一权威源）
├── AGENTS.md                       ← Agent 行为指南
├── AGENT-CONFIG.md                 ← 智能体配置手册
├── DESIGN.md                       ← 设计系统 token (待创建)
├── CHANGELOG.md                    ← 改动报告 (每次变更记录)
│
├── .gitignore
├── .github/
│   └── agents/
│       └── gmod-ui-crafter.agent.md
│
├── skills/
│   └── skills-master-reference/
│       └── SKILL.md
│
├── src/
│   ├── index.html                  ← 主入口 — 窗口框架
│   ├── css/
│   │   ├── themes/
│   │   │   ├── apple.css           ← Apple 白色主题
│   │   │   ├── stripe.css          ← Stripe 暗色主题
│   │   │   └── claude.css          ← Claude 奶油主题
│   │   ├── layout.css              ← 布局/网格/侧边栏
│   │   ├── components.css          ← 按钮/输入/卡片/表格
│   │   ├── animations.css          ← 动效关键帧
│   │   └── base.css                ← 重置/基础/全局变量
│   │
│   ├── js/
│   │   ├── app.js                  ← 主控制器 — 初始化/路由/事件
│   │   ├── theme.js                ← 主题切换引擎
│   │   ├── sidebar.js              ← 侧边栏逻辑
│   │   ├── commands.js             ← 命令模块
│   │   ├── users.js                ← 用户模块
│   │   ├── props.js                ← 道具模块 (三级层叠)
│   │   ├── bans.js                 ← 封禁模块
│   │   ├── settings.js             ← 设置模块 (含 xgui/通用)
│   │   └── bridge.js               ← gmod.Send/Receive 桥接层 (stub)
│   │
│   └── mock/
│       ├── players.json            ← 模拟玩家数据
│       ├── spawnlist.json          ← 模拟道具数据
│       ├── commands.json           ← 模拟命令数据
│       └── bans.json               ← 模拟封禁数据
│
└── docs/
    └── reports/                    ← 每次改动报告
        └── 2026-07-06-init.md
```

---

## 七、Lua↔HTML 桥接契约（草案，后续实现）

```javascript
// HTML → Lua (发送操作指令)
gmod.Send("ulx:command:execute",    { cmd, args, target });
gmod.Send("ulx:user:action",        { action, target, reason });
gmod.Send("ulx:prop:spawn",         { class, target, count, mode });
gmod.Send("ulx:ban:add",            { target, reason, duration });
gmod.Send("ulx:ban:remove",         { banId });
gmod.Send("ulx:settings:save",      { module, key, value });
gmod.Send("ulx:theme:switch",       { themeId });
gmod.Send("ulx:ready",             {});  // HTML 加载完成

// Lua → HTML (推送数据)
gmod.Receive("ulx:players:update",  (data) => { /* 玩家列表 */ });
gmod.Receive("ulx:spawnlist:load",  (data) => { /* 道具数据 */ });
gmod.Receive("ulx:commands:load",   (data) => { /* 命令列表 */ });
gmod.Receive("ulx:bans:update",     (data) => { /* 封禁记录 */ });
gmod.Receive("ulx:settings:load",   (data) => { /* 设置数据 */ });
gmod.Receive("ulx:theme:init",      (data) => { /* 初始化主题 */ });
gmod.Receive("ulx:notification",    (data) => { /* 通知弹窗 */ });
```

---

## 八、状态机

```
         ┌──────────────┐
         │   INIT        │  HTML 加载 → 发送 ulx:ready
         │   加载 mock   │
         └──────┬───────┘
                │ Lua 推送数据 (ulx:*:load)
                ▼
         ┌──────────────┐
         │   READY       │  所有模块就绪，等待交互
         │   模块: 命令   │
         └──────┬───────┘
                │ 用户点击侧边栏
                ▼
         ┌──────────────┐
         │   MODULE       │  切换模块 → 内容区重新渲染
         │   SWITCH       │
         └──────┬───────┘
                │ 用户在模块内操作
                ▼
         ┌──────────────┐
         │   ACTION       │  执行操作 → gmod.Send() → 等待结果
         │   PENDING      │
         └──────┬───────┘
                │ ulx:notification (success/error)
                ▼
         ┌──────────────┐
         │   RESULT       │  显示通知 → 回到 READY
         └──────────────┘
```

---

## 九、下一步

1. ✅ 框架结构图完成 (FRAMEWORK.md)
2. ⏳ 创建 `DESIGN.md` — 三主题完整 token 定义
3. ⏳ 创建 `src/mock/` — 模拟数据文件
4. ⏳ 创建 `src/css/themes/` — 三套主题 CSS
5. ⏳ 创建 `src/css/layout.css` — 窗口框架布局
6. ⏳ 创建 `src/index.html` — 主入口骨架
7. ⏳ 逐模块实现交互逻辑
