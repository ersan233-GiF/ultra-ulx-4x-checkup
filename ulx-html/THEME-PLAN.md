# 主题系统改造方案

> 基于 Stripe / Apple / Claude 三套 DESIGN.md 完整设计叙事
> 日期: 2026-07-08 | 目标文件: `src/index.html`

---

## 一、三主题设计哲学对照

| 维度 | Stripe (默认) | Apple | Claude |
|------|:---:|:---:|:---:|
| **底色** | 深海军蓝 `#0d253d` | 纯白 `#ffffff` | 暖奶油 `#faf9f5` |
| **表面** | 暗蓝灰 `#132a45` | 羊皮纸 `#f5f5f7` | 米白 `#f5f0e8` |
| **主色调** | 电光靛 `#533afd` | 行动蓝 `#0066cc` | 暖珊瑚 `#cc785c` |
| **正文** | 冷白 `#f6f9fc` | 近黑 `#1d1d1f` | 墨黑 `#141413` |
| **边框** | 蓝灰 `#e3e8ee`/`#1e3a5f` | 淡灰 `#e0e0e0` | 暖灰 `#e6dfd8` |
| **按钮圆角** | pill (9999px) | pill (9999px) | md (8px) |
| **气质** | 数据密集/金融 | 留白克制/产品优先 | 编辑人文/暖调 |
| **禁止** | 阴影无、ruby不用作按钮 | 无装饰渐变、无阴影chrome | 不用冷蓝+石板色 |

---

## 二、现文件色值与语义角色映射

### 2.1 全局框架

| 元素 | 当前色 | 语义角色 | Stripe token | Apple token | Claude token |
|------|--------|---------|-------------|-------------|--------------|
| `#wrap` bg | `#0d253d` | 画布底 | `ink` #0d253d | `canvas` #ffffff | `canvas` #faf9f5 |
| `#topbar` bg | `#0d253d` | 顶栏 | `ink` | `canvas` | `canvas` |
| `#topbar` border | `#1e3a5f` | 顶栏边 | `hairline` (dark variant) | `hairline` #e0e0e0 | `hairline` #e6dfd8 |
| `body` text | `#f6f9fc` | 全局字色 | `canvas-soft`/on-dark | `ink` #1d1d1f | `ink` #141413 |
| `#lside` bg | `#132a45` | 侧栏面 | `surface` → #132a45 | `canvas-parchment` #f5f5f7 | `surface-soft` #f5f0e8 |
| `#lside` border | `#1e3a5f` | 侧栏边 | `hairline` | `hairline` | `hairline` |
| `#content` bg | `#132a45` | 内容面 | `surface` | `canvas-parchment` | `surface-soft` |
| `#content` dashed | `#533afd` | 主色框 | `primary` | `primary` | `primary` |
| `#sbar` bg | `#132a45` | 状态栏 | `surface` | `canvas-parchment` | `surface-soft` |
| `#sbar` text | `#64748d` | 次要字 | `ink-mute` | `ink-muted-48` #7a7a7a | `muted` #6c6a64 |

### 2.2 导航按钮 (.lbtn)

| 状态 | 当前色 | Stripe token | Apple token | Claude token |
|------|--------|-------------|-------------|--------------|
| 默认 bg | `#126193` | 自定义(非token) | `primary` #0066cc | `primary` #cc785c |
| 默认 border | `#006eaf` | 自定义 | `primary` 深 | `primary-active` #a9583e |
| hover bg | `#1a7ab8` | 提亮 | `primary-focus` #0071e3 | `primary-active` |
| active bg | `#533afd` | `primary` | `primary` | `primary` |

### 2.3 面板 (.panel / .cp)

| 元素 | 当前色 | Stripe | Apple | Claude |
|------|--------|--------|-------|--------|
| `.panel` bg | `#132a45` | `surface` | `canvas-parchment` | `surface-soft` |
| `.panel` border | `#1e3a5f` | `hairline` | `hairline` | `hairline` |
| `.cp` bg | `#132a45` | `surface` | `canvas-parchment` | `surface-soft` |
| `.cp` border | `#1e3a5f` | `hairline` | `hairline` | `hairline` |
| `.cp-tab` bg | `#1f3f60` | `surface-elevated` | `surface-pearl` #fafafc | `surface-card` #efe9de |
| `.cp-tab.active` | `#126193` | `primary` | `primary` | `primary` |

### 2.4 用户面板 (day 20-22)

| 元素 | 当前色 | 角色 |
|------|--------|------|
| `#user-panel` bg | `#132a45` | 面板面 |
| `#user-sidebar` bg | `#0a4c75` | 侧栏深底 |
| `#user-main` bg | `#0a4c75` | 主区深底 |
| `.ugrp-btn` | `#126193` | 次按钮 |
| `.ugrp-btn.active` | `#1ba1e2` | 激活按钮 |
| `#user-list-bg` | `#132a45` | 列表桌布 |
| `.ulist-row` | `#1a3559` (#f6f9fc字) | 行底色 |
| `.ulist-row:hover` | `#126193` | 悬停 |
| `#user-search-bar` | `#dae8fc` (#141413字) | 搜索栏 |
| `#user-detail .ud-btn` | `#fff` (#141413字) | 详情按钮 |

### 2.5 设置/道具/其他

| 元素 | 当前色 | 角色 |
|------|--------|------|
| `#set-panel` bg | `#132a45` | 面板面 |
| `#set-menu` bg | `#193757` | 菜单栏 |
| `.stab` bg | `#1e4166` | 标签 |
| `.stab.active` | `#1ba1e2` | 激活标签 |
| `#client-wrap` bg | `#003366` | 客户端面板 |
| `.cli-sidebar` bg | `#033b77` | 客户端侧栏 |
| `.cli-sbtn` bg | `#1e4166` | 客户端标签 |
| `.cli-actbtn` bg | `#1ba1e2` | 操作按钮 |
| `#prop-menu` bg | `#1e4166` | 道具菜单 |
| `.ptab` bg | `#1e4166` | 道具标签 |
| `.ptab.active` bg | `#1ba1e2` | 道具激活 |
| `#prop-sidebar` bg | `#126193` | 道具侧栏 |
| `.prop-btn` bg | `#1e4166` | 道具按钮 |
| `.prop-item` bg | `#126193` | 道具项 |
| `#prop-content` bg | `#0d253d` | 道具内容 |

---

## 三、修改方案

### 策略：覆盖层追加（不改现有 CSS 一行）

在 `</style>` 前追加完整的 `[data-theme]` 覆盖块，Stripe 默认不需任何覆盖（即现有 CSS），Apple/Claude 覆盖所有色值。

### 3.1 覆盖块位置

**靶向**: `src/index.html` 第 ~296 行（`</style>` 之前，现有 theme override 块位置）

### 3.2 Apple 主题覆盖清单（20条规则）

```css
#wrap[data-theme="apple"] #wrap{background:#fff}
#wrap[data-theme="apple"] #topbar{background:#fff;border-color:#e0e0e0}
#wrap[data-theme="apple"] body,#wrap[data-theme="apple"]{color:#1d1d1f}
#wrap[data-theme="apple"] #lside{background:#f5f5f7;border-color:#e0e0e0}
#wrap[data-theme="apple"] #ctop{background:#f5f5f7;border-color:#e0e0e0}
#wrap[data-theme="apple"] #content{background:#f5f5f7;border-color:#0066cc}
#wrap[data-theme="apple"] #sbar{background:#f5f5f7;border-color:#e0e0e0;color:#7a7a7a}
#wrap[data-theme="apple"] #ucard{background:#f5f5f7;border-color:#e0e0e0}
#wrap[data-theme="apple"] #ucard:hover{background:#fafafc}
#wrap[data-theme="apple"] #uinfo{background:#f5f5f7;border-color:#e0e0e0;color:#333}
#wrap[data-theme="apple"] #uset{background:#f5f5f7;border-color:#e0e0e0}
#wrap[data-theme="apple"] .lbtn{background:#0066cc;border-color:#004499}
#wrap[data-theme="apple"] .lbtn:hover{background:#0071e3}
#wrap[data-theme="apple"] .lbtn.active{background:#0066cc;border-color:#0066cc}
#wrap[data-theme="apple"] .panel{background:#f5f5f7!important;border-color:#e0e0e0!important}
#wrap[data-theme="apple"] .cp{background:#f5f5f7;border-color:#e0e0e0}
#wrap[data-theme="apple"] .cp-tab{background:#fafafc;color:#333}
#wrap[data-theme="apple"] .cp-tab.active{background:#0066cc;color:#fff}
#wrap[data-theme="apple"] #welcome h1{color:#1d1d1f}
#wrap[data-theme="apple"] #welcome p{color:#7a7a7a}
/* 继续: lsearch, cp-body, #prop-*, #set-*, .sbox-*, .cli-*, #user-*, .sort-btn, .ugrp-btn, .ulist-row, .ud-btn */
```

### 3.3 Claude 主题覆盖清单（20条规则）

```css
#wrap[data-theme="claude"] #wrap{background:#faf9f5}
#wrap[data-theme="claude"] #topbar{background:#faf9f5;border-color:#e6dfd8}
#wrap[data-theme="claude"] body,#wrap[data-theme="claude"]{color:#141413}
#wrap[data-theme="claude"] #lside{background:#f5f0e8;border-color:#e6dfd8}
...
#wrap[data-theme="claude"] .lbtn{background:#cc785c;border-color:#a9583e}
...
```

### 3.4 Stripe 主题（无需覆盖）

Stripe = 当前 CSS 原生色，`data-theme` 不设置或设为 `stripe` 时无覆盖生效。

---

## 四、覆盖范围总计

| 区域 | 选择器数量 | 状态 |
|------|:---:|------|
| 框架 (wrap/topbar/lside/content/sbar) | 6 | 已覆盖 ✅ |
| 全局文字 (body, welcome) | 3 | 已覆盖 ✅ |
| 导航 (.lbtn) | 3 | 已覆盖 ✅ |
| 面板 (.panel, .cp, .cp-tab) | 4 | 需补全 ⚠️ |
| 用户卡片/信息/设置入口 | 4 | 需补全 ⚠️ |
| 命令面板 (.cp-srch, .cp-body) | 2 | 需补全 ⚠️ |
| 道具面板 (#prop-*, .ptab) | 5 | 需补全 ⚠️ |
| 设置面板 (#set-*, .stab, .cli-*) | 7 | 需补全 ⚠️ |
| 沙盒面板 (.sbox-*) | 2 | 需补全 ⚠️ |
| 用户面板 (#user-*, .ugrp, .ulist, .ud, .sort) | 8 | 需补全 ⚠️ |
| 搜索/输入 (.cp-srch, #lsearch) | 2 | 需补全 ⚠️ |
| **合计需补全** | **~30条/主题** | |

---

## 五、实施顺序

### Phase 1: 补全框架级覆盖（10分钟）
- 补全 `#ctop`, `#uinfo`, `#uset`, `#lsearch`, `#uc-name`, `#uc-sid`
- 覆盖 Apple × 6 + Claude × 6 = 12 条

### Phase 2: 补全面板级覆盖（10分钟）
- 补全 `.cp`, `.cp-tab`, `.cp-srch`, `.cp-body`
- 补全 `#prop-*`, `.ptab`, `.prop-btn`, `.prop-item`
- 补全 `#set-*`, `.stab`, `.cli-*`, `.sbox-*`
- 覆盖 Apple × 15 + Claude × 15 = 30 条

### Phase 3: 补全用户面板覆盖（5分钟）
- 补全 `#user-*`, `.ugrp-btn`, `.ulist-row`, `.ud-btn`, `.sort-btn`
- 覆盖 Apple × 8 + Claude × 8 = 16 条

### Phase 4: 验证（5分钟）
- 浏览器切换主题，逐区域检查色值是否正确
- 确认无布局偏移
