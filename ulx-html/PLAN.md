# Ultra ULX 面板重构 · 任务计划书

> 基于 `初始布局主视图.drawio.svg` 的完整设计规格
> 日期：2026-07-10

---

## 一、设计回溯（Q&A 全过程）

### 1.1 面板尺寸

| 参数 | 值 |
|------|-----|
| 基准分辨率 | **960 × 540** |
| 设计逻辑 | 1920×1080 的 1/4 面积，16:9 宽屏 |
| 最小边界 | 1280×720（缩放比 0.67） |
| 最大边界 | 1920×1080（等比居中，不放大） |

### 1.2 双层骨架

```
Layer 1 — 底层桌布 (960×540, 5px 全局间距)
    │
    └── Layer 2 — UI 框架
          ├── 顶部信息栏    [5,5]    950×30
          ├── 界面主侧栏    [5,40]   165×405
          ├── 主面板信息栏  [175,40] 780×30
          ├── 主面板        [175,75] 780×425
          ├── 用户面板      [5,450]  165×50
          └── 底部信息栏    [5,505]  950×30
```

### 1.3 动画策略

| 决策点 | 结论 |
|--------|------|
| 触发时机 | **首次加载播放一次**（"开机动画"模式），后续打开直接展示；重进服务器重置 |
| 总时长 | **~0.7s**（基于 400px/s 滑动速度，3~10 按钮自适应） |
| 缓动函数 | **cubic-bezier(0.22, 1, 0.36, 1)**（ease-out，快起慢停） |
| 按钮动画 | 从侧边栏左边界外滑入，`overflow: hidden` 裁剪 |
| 按钮 stagger | `150px / N`（N=按钮数），每个比下一个领先 stagger px |
| 搜索框动画 | 从侧边栏顶部向下滑入归位，与按钮**同时进行** |
| 实现方式 | `requestAnimationFrame` 连续时间函数，帧率越高越流畅 |

### 1.4 按钮动画差分公式

```
总差程 = 150px（一个按钮宽度）
stagger = 150 / N      （px/按钮）

示例：
  N=3  → stagger=50px  → 按钮0领先按钮2总计100px
  N=6  → stagger=25px  → 按钮0领先按钮5总计125px
  N=10 → stagger=15px  → 按钮0领先按钮9总计135px

恒等式：按钮数量不影响总时长，只影响阶梯密度。
```

### 1.5 颜色策略

**本轮不使用任何预设颜色方案。** 所有颜色配置为 CSS 变量，方便日后随时调整：

```css
:root {
  --color-canvas-bg:       /* 底层桌布背景 */
  --color-canvas-border:   /* 底层桌布边框 */
  --color-topbar-bg:       /* 顶部栏背景 */
  --color-topbar-border:   /* 顶部栏边框 */
  --color-bottombar-bg:    /* 底部栏背景 */
  --color-bottombar-border:/* 底部栏边框 */
  --color-sidebar-bg:      /* 侧栏背景 */
  --color-sidebar-border:  /* 侧栏边框 */
  --color-mainpanel-bg:    /* 主面板背景 */
  --color-mainpanel-border:/* 主面板边框 */
  --color-userpanel-bg:    /* 用户面板背景 */
  --color-userpanel-border:/* 用户面板边框 */
  --color-btn-bg:          /* 侧栏按钮背景 */
  --color-btn-border:      /* 侧栏按钮边框 */
  --color-btn-text:        /* 侧栏按钮文字 */
  --color-search-bg:       /* 搜索框背景 */
  --color-search-border:   /* 搜索框边框 */
  --color-search-text:     /* 搜索框文字 */
  --color-title:           /* 标题文字 */
  --color-text:            /* 正文 */
  --color-text-muted:      /* 次要文字（null占位符） */
  --color-status-dot:      /* 状态指示灯 */
}
```

### 1.6 字体规格

| 位置 | 字号 | 字重 | 备注 |
|------|------|------|------|
| 顶部栏 "Ultra Ulx" | 14px | 600 (semibold) | — |
| 主面板 "ultra ulx" | 18px | 700 (bold) | drawio 已指定 |
| 主面板 "感谢您的使用" | 8px | 400 (regular) | drawio 已指定 |
| 底部栏字段 | 8px | 400 (regular) | drawio 已指定 |
| 搜索框 placeholder | 11px | 400 (regular) | #818181 灰 |

### 1.7 预设占位内容

| 区域 | 内容 |
|------|------|
| 底部栏 | `当前服务器: null` `|` `玩家数量: null` `|` `当前地图: null` `|` `null/ms` `|` `null-null-null`（年月日，可接入实时） |
| 用户面板 | 头像 40×40 圆形 + `玩家名称: null` + `steamID: null` |
| 主面板 | `ultra ulx` + `感谢您的使用` |
| 侧栏按钮 | 空白占位（下轮填充文字） |
| 搜索框 | placeholder "搜索" |
| 右上角控制点 | 3 个圆形按钮（功能下轮配） |

### 1.8 重置模式

`sessionStorage` 记录 `ulx-animation-played` 标志：
- `null` → 播放动画，写入 `true`
- `true` → 跳过动画，直接显示
- 关闭浏览器 = sessionStorage 清空 = 下次打开重播

---

## 二、任务拆解

### Task 0 — 全局配置体系 `src/js/config.js`（★ 核心基础设施）

**设计理念**：所有可变参数集中在 `ULX_CONFIG` 对象中。后期任何调整——尺寸、颜色、文案、动画速度、圆角——只改此文件，不动 HTML/CSS/动画逻辑。

**三层注入机制**：

```
ULX_CONFIG (JS 对象, 唯一修改点)
      │
      ├──(1) DOM 坐标注入──→ 内联 style="left:...; top:...; width:...; height:..."
      │                       每个 div 的 x/y/w/h 由 JS 实时写入
      │
      ├──(2) CSS 变量注入──→ document.documentElement.style.setProperty(...)
      │                       颜色/字号/字重/圆角 → 全局 var() 可引用
      │
      └──(3) JS 参数注入──→ 动画引擎读取 CONFIG.anim
                              按钮数/速度/缓动 → 不硬编码
```

**优点**：
- 后期调整主侧栏宽度 165→200：改 CONFIG 一个数字，坐标链式自动重算
- 后期换配色方案：改 CONFIG.color 下 20 个值，无需搜索替换 CSS
- 后期改按钮字：改 CONFIG.text.btnLabels 数组，无需动 HTML
- 后期接入 Lua 数据：用 CONFIG 的默认值做 fallback，有真实数据时覆盖

### Task 1 — 创建纯 CSS 变量文件 `src/css/vars.css`

- 定义所有颜色变量（按 1.5 清单）
- 定义字体变量、间距变量、圆角变量
- 定义动画 duration/easing 变量

### Task 2 — 创建静态骨架 `src/index.html`

- 双层 div 结构（桌布层 + 框架层）
- 7 区域精确布局（绝对定位，坐标按 1.2）
- 占位文字按 1.7 填入
- CSS 变量全部引用 vars 类名，不使用任何硬编码颜色值
- 侧边栏设置 `overflow: hidden`

### Task 3 — 实现动画引擎 `src/js/anim.js`

- `requestAnimationFrame` 驱动的连续时间函数
- 搜索框：`translateY(-30px → 0)`，0.15s
- 按钮：`translateX(-150px → 0)`，stagger = 150/N，400px/s
- 总时长自适应 N 值（3~∞）
- 动画完成回调 → 设置 sessionStorage 标志

### Task 4 — 实现开机动画逻辑

- 检测 `sessionStorage['ulx-animation-played']`
- 若未播放 → 执行 Task 3 动画序列
- 若已播放 → 直接渲染静态布局

### Task 5 — 接入实时日期

- `new Date()` 生成 `YYYY-MM-DD` 格式填入底部栏日期位

### Task 6 — 验证（纯数值，不截图）

- 浏览器打开，首次加载 → `page.evaluate()` 取每区域 `getBoundingClientRect()` 比对 CONFIG 预期值
- 刷新浏览器 → 确认动画不再播放
- 关闭标签页重开 → 确认动画重新播放
- 按钮数量自适应测试（3/6/10 按钮验证 stagger 正确）
- ❌ 禁止截图验证——OCR 误读是幻觉主因

---

## 三、目录架构

```
html布局设计草案/
│
├── PLAN.md                          ← 本计划书（修改记录 + 任务追踪）
├── CHANGELOG.md                     ← 变更日志
├── DESIGN.md                        ← 设计系统文档（后期用）
│
├── htdm界面草图设计/                 ← drawio 设计源文件（只读参考）
│   ├── 初始布局.drawio.svg
│   ├── 初始布局主视图.drawio.svg
│   └── ... (14 files total)
│
├── src/                             ← ★ 生产代码
│   ├── index.html                   ← 主入口（单文件，引用 css/js）
│   ├── css/
│   │   └── vars.css                 ← CSS 变量：颜色/字体/间距/圆角/动画参数
│   ├── js/
│   │   ├── config.js                ← ★ ULX_CONFIG 全局配置（唯一修改点）
│   │   ├── inject.js                ← 配置注入器：CONFIG → CSS变量 + DOM坐标
│   │   ├── anim.js                  ← 动画引擎：RAF 驱动的按钮/搜索框动画
│   │   └── main.js                  ← 主控制器：启动流程 + sessionStorage 判读
│   └── mock/                        ← 模拟数据（后期可被 Lua 替换）
│       ├── spawn-data.json          ← 道具数据（从旧版迁移）
│       └── players.json             ← 玩家数据（从旧版迁移）
│
└── tools/                           ← 开发辅助工具
    └── verify.html                  ← 坐标验证器（见 5.2）
```

## 四、配置文件清单

| 文件 | 类型 | 配置什么 | 谁读取 |
|------|------|---------|--------|
| `config.js` | JS 对象 | 尺寸/坐标/颜色/字体/圆角/动画/文案 | `inject.js` + `main.js` + `anim.js` |
| `vars.css` | CSS 变量 | 色值/字号/字重/圆角/动画时长/缓动 | 所有 CSS 规则（通过 `var(--xxx)`） |
| `main.js` | JS 逻辑 | sessionStorage 键名、首次加载行为 | 自己 |
| `anim.js` | JS 逻辑 | easing 函数、RAF 调度参数 | 自己 |

**它们的关系**：

```
config.js ──(inject.js 写入)──→ vars.css 的 CSS 变量被 HTML 元素引用
config.js ──(inject.js 写入)──→ DOM 元素的内联 style 定位
config.js ──(anim.js 读取)───→ 动画参数（按钮数/速度/stagger）
config.js ──(main.js 判断)───→ 开机动画开关
```

---

## 五、前期布局、后期受益的想法

### 5.1 坐标自动推导

CONFIG 中只定义**锚点**，其余坐标由函数计算：

```js
// 只定义这些
CONFIG.layout.canvas  = { w: 960, h: 540, margin: 5 }
CONFIG.layout.sidebar = { w: 165 }

// 以下自动推导
mainPanel.x = canvas.margin + sidebar.w + canvas.margin  // = 5 + 165 + 5 = 175
mainPanel.w = canvas.w - mainPanel.x - canvas.margin     // = 960 - 175 - 5 = 780
```

**后期收益**：改侧边栏宽度一个值，主面板/主面板信息栏/用户面板坐标全部自动跟新，不可能出现对齐错位。

### 5.2 坐标验证器 `tools/verify.html`

一个独立小页面，接受两份坐标数据做对比：
- 标准数据：从 drawio SVG 的 mxGeometry XML 直接解析（非截图）
- 注入数据：从 `getBoundingClientRect()` 计算

验证器逐区域比对 x/y/w/h，偏差超过 1px 显示红色警告。纯数值比对，不依赖任何图像识别。

**后期收益**：每次改 CONFIG 后跑一次，秒级确认所有区域位置正确。再也不会出现 "content 左边缘和 menu 左边缘差 6px" 这种问题。

### 5.3 Lua 桥接预备位

`inject.js` 预留 `updateFromLua(data)` 接口——目前用 CONFIG 默认值，后期调用此函数即可替换为 GMod hook 传回的真实数据：

```js
// 当前（占位）
CONFIG.text.bottomBar.server = 'null'

// 后期（一行接入）
function updateFromLua(data) {
  if (data.serverName) CONFIG.text.bottomBar.server = data.serverName;
  // ...
}
```

**后期收益**：从静态 demo 到接入 GMod 无缝过渡，接口早已就位。

### 5.4 主题热切换预留

CONFIG 中按主题分组颜色：

```js
CONFIG.themes = {
  stripe: { canvasBg:'#0d253d', sidebarBg:'#132a45', ... },
  apple:  { canvasBg:'#ffffff', sidebarBg:'#f5f5f7', ... },
  claude: { canvasBg:'#faf9f5', sidebarBg:'#f5f0e8', ... }
}
CONFIG.theme = 'stripe';  // 当前激活主题
```

切换主题 = `CONFIG.theme = 'apple'` → `inject()` 重写所有 CSS 变量。

**后期收益**：上次三主题隔离的混乱不会再发生——所有颜色在一处管理，换主题不会出现颜色泄漏。

### 5.5 版本号标记

CONFIG 顶部写死版本号：

```js
CONFIG.version = '3.0.0-alpha'
```

页面渲染后在底部栏角落显示（或 console 显示），方便截图反馈问题时确认版本。

---

## 六、关键约束

- ❌ 不使用任何外部 CDN 依赖
- ❌ 不硬编码任何颜色值（全部走 CSS 变量）
- ❌ 不硬编码任何坐标值（全部走 CONFIG.layout）
- ❌ 不添加 drawio 中未定义的元素
- ❌ 不写入侧栏按钮文字
- ✅ 动画使用纯 RAF 函数，帧率自适应
- ✅ GMod CEF 兼容（Chromium ≤85，无 ES modules）
- ✅ 改参数 = 改 CONFIG，不为调参改核心代码
