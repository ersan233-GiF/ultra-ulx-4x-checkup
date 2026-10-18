# Ultra ULX 4.x 新界面 · 体检报告

> 审计日期：2026-10-01
> 审计对象：`E:\steam\steamapps\common\GarrysMod\garrysmod\html布局设计草案`
> 参照对象：`E:\steam\steamapps\common\GarrysMod`（游戏本体 CEF 与自带 HTML/Lua 实现）
> **本次审计未修改原型仓库中的任何文件。** 游戏内实测只在游戏侧临时脚手架中进行，未触碰 ULX 源码。
> 所有结论附可复现命令或文件行号，见附录 A。

---

## 0. 摘要

1. **原型是活的，而且在真实 GMod 里跑通了。** 已进游戏实测（GMod 13 / CEF 86）：脚本全部执行、开机动画跑完、6 个按钮生成、中文正常显示、**JS 报错 0 条**。面板恰好 960×540 时视口也是 960×540，与设计 1:1。
2. **CEF 版本口径要改。** README 写"目标 Chromium ≤ 85"，实测 `libcef.dll` = **chromium-86.0.4240.198**，页面 UA 也确认是 86。真实上限是 86。
3. **当前 `src/` 对 Chromium 86 零兼容风险。** 0 处箭头函数/模板字符串/可选链，0 处 ES module，0 处 `fetch`；进游戏后也确实 0 报错。这是有意为之的设计，务必保持。
4. **最大缺口是没有桥。** `src/` 里 0 处 `gmod`/`QueueJavascript` 痕迹，README 教的 `gmod.Receive(...)` 在代码里不存在；被删的 `bridge.js` 对 GMod API 的假设是**错的**。正确契约见 5.1，**已在游戏内两条通道都验证通过**。
5. **没有任何缩放适配，这是接入前必须补的。** 实测：面板 2560×1600 时，960×540 的界面钉死在左上角，右边空 1600px、下边空 1060px。
6. **被删的 4,345 行可以完整捞回。** `14e89fe`（2026-07-09）一次性删掉 24 个文件；`14e89fe^` 可取回全部原文，`.history/` 里另有更细快照。

---

## 1. 原型当前是什么

### 1.1 文件清单（6 个文件，共 949 行）

| 文件 | 行数 | 职责 |
|---|---:|---|
| `src/index.html` | 82 | DOM 骨架 + 脚本加载顺序 |
| `src/css/vars.css` | 321 | 纯结构性样式，全部走 `var()` |
| `src/js/config.js` | 199 | 唯一参数源（坐标/颜色/字体/动画/文案） |
| `src/js/inject.js` | 183 | config → CSS 变量 + DOM 内联坐标 + 按钮生成 |
| `src/js/anim.js` | 121 | 两阶段开机动画引擎 |
| `src/js/main.js` | 43 | 启动控制器 |

### 1.2 布局规格

960×540 固定画布，全局间距 5px：

| 区域 | 坐标 (x,y,w,h) | 圆角 |
|---|---|---|
| canvas | 0,0,960,540 | 9px |
| topBar | 5,5,950,30 | 4.5px |
| sidebar | 5,40,165,405 | 3px |
| mainPanelHdr | 175,40,780,30 | 4.5px |
| mainPanel | 175,75,780,425 | 4.25px |
| userPanel | 5,450,165,50 | 4.5px |
| bottomBar | 5,505,950,30 | 5.1px |

---

## 2. 游戏内实测（本轮新增，最重要的一节）

### 2.1 测试方法

用你前代那套隧道：`Ultra ULX Dev Tools` 的文件桥（`data/ultra_ulx_dev_bridge/inbox → outbox`），v0.3.2。

- 启动：`gmod.exe -steam -console -condebug -windowed -noborder -w 2560 -h 1600 +developer 1 +map gm_construct +sv_lan 1 +sv_cheats 1`
- 探针：`include_client` 热加载 `ultra_ulx_dev_bridge/client/zz_proto_probe.lua`（无需重启即可反复迭代）
- 面板：裸 `DHTML` + `MakePopup()`，尺寸与位置由 `data/ulxproto_args.json` 控制
- 数据来源：`data/ulxproto_result.json`（页面内 `getComputedStyle` / `getBoundingClientRect`）+ `garrysmod/console.log` + DPI-aware 窗口截图

### 2.2 结果

![游戏内 960x540 一比一](shots/ingame-960x540-1to1.png)

上图是真实 GMod 里、无边框、面板恰好 960×540 时的 1:1 原图（非浏览器渲染）。

| 检查项 | 实测值 | 判定 |
|---|---|---|
| 页面 UA | `Chrome/86.0.4240.198 ... GMod/13` | CEF 86 确认 |
| `asset://` 能否解析插件内 HTML | `asset://garrysmod/html/ulxproto/index.html` 加载成功 | **可以** |
| `devicePixelRatio` | `1` | 与设计 1:1，无需换算 |
| 960×540 面板下的视口 | innerW=960, innerH=540 | 完全吻合 |
| 滚动溢出 | scrollW=960, scrollH=540 | 无溢出 |
| 四个脚本是否执行 | `hasConfig/hasAnim` 均为 true，scriptCount=4 | 全部加载 |
| 开机动画 | `titleOpacity=1`、topbar `translateY(0px)`、sidebar height `405px` | **跑完并归位** |
| `requestAnimationFrame` | 在 GMod CEF 中正常触发（动画完成即证明） | 正常 |
| 按钮生成 | `btnCount=6` | 正常 |
| 日期注入 | `2026-10-01` | 正常 |
| **JS 报错** | `console.log` 中 `[HTML]` 行数 = **0** | **零报错** |
| 中文渲染 | 截图实证：搜索/感谢您的使用/当前服务器/玩家数量/当前地图/玩家名称 | 正常，无豆腐块 |
| 画布底色 | 像素采样 4 点全部命中 `#dae8fc` | 精确绘制 |

### 2.3 两条 JS→Lua 通道都验证通过

| 通道 | 验证方式 | 结果 |
|---|---|---|
| `AddFunction` | `html:AddFunction("ulxprobe","report",fn)`，页面调用 `ulxprobe.report(json)` | 成功，十余次 JSON 回传落盘 |
| `console.log("RUNLUA:...")` | 页面执行 `console.log('RUNLUA:file.Write(...)')`（需 `SetAllowLua(true)`） | 成功，`ulxproto_runlua.txt` = `RUNLUA_OK` |

### 2.4 缩放缺口：实测比预想更严重

![全屏面板下的实际表现](shots/ingame-fullscreen-panel.png)

面板给满 2560×1600 时的实拍：**界面钉死在左上角 960×540，右边空 1600px、下边空 1060px，不缩放也不居中。**

| 面板尺寸 | innerW×innerH | canvas 位置 | 死区 |
|---|---|---|---|
| 960×540 | 960×540 | 0,0 | 0 |
| 1600×900（DFrame 承载） | 1590×866 | 0,0,960,540 | 右 630px / 下 326px，死区为 CEF 默认灰 `rgb(108,111,114)` |
| 2560×1600（无边框） | 2560×1600 | 0,0,960,540 | 右 1600px / 下 1060px，死区透明（露出游戏世界） |

也就是说：**面板必须恰好是 960×540，界面才成立**。任何其他尺寸都会带来一块死区。`PLAN.md` 要求的"最小 1280×720 缩放 0.67、最大 1920×1080 等比居中"在代码里完全没有实现。

### 2.5 新界面 vs 老界面（同屏实拍）

![新旧界面对照](shots/ingame-new-vs-old-ui.png)

背景是现役 ULX 的 VGUI 界面（MOTD 窗口：关于此服务器 / 规则 / 举报违规行为），前景是新原型。老界面的信息密度、层级和字体都明显是另一个时代的东西——这正好说明 4.x 换 HTML 的方向是对的。

---

## 3. 文档与代码的脱节（9 处）

| # | 文档 | 文档声称 | 代码现实 | 影响 |
|---|---|---|---|---|
| 1 | README | 目标 Chromium ≤ 85 | 实测 chromium-86.0.4240.198 | 口径保守一档 |
| 2 | README | `panel:OpenURL("file:///garrysmod/html/index.html")` | GMod 用 `asset://`；实测 `asset://garrysmod/html/...` 可用 | 照抄 `file://` 会加载失败 |
| 3 | README | 与 Lua 通信走 `gmod.Receive('EventName', ...)` | `src/` 里没有任何 `gmod` 痕迹 | 桥不存在 |
| 4 | CODE-REPORT.md | 22 文件模块化架构 | 已被 `14e89fe` 删除，`src/` 只剩 6 个文件 | 审计报告已过期 |
| 5 | DESIGN.md / FRAMEWORK.md | 1920×1080、三主题、组件库 | 实际 960×540 绝对定位，无 `data-theme` | 两套规格并行 |
| 6 | THEME-PLAN.md | 逐元素色值映射表 | 未落进 `vars.css`；`config.color` 仍是 drawio 原色 | 视觉未定 |
| 7 | CHANGELOG.md | "支持 `prefers-reduced-motion`" | `grep` 0 命中 | 无障碍声明不实 |
| 8 | main.js 头注释 | "读取 sessionStorage 判读是否需要播放 / 非首次直接显示" | 代码**始终**播放；`sessionStorage` 0 命中 | 注释与实现矛盾 |
| 9 | vars.css 头注释 | "绝对不硬编码任何数值" | `960px`/`540px`/`clip: rect(...)`/`3.75px`/`16px` 仍硬编码 | 单一数据源被破坏 |

另有三个死配置：`config.js:169 text.btmDateVal`、`config.js:181 misc.animPlayedKey` 定义了无人读取；`config.js:180 misc.version = '3.0.0-alpha'` 与"4.x"目标、主插件 `addon.json` 的 `2.98.52` 三方不一致。

---

## 4. 单一数据源被破坏

`config.js` 自称唯一参数源，但**动画起始位置有 8 个魔数同时硬编码在 CSS 和 JS 两处**，且大部分不在 config 里：

| 元素 | vars.css | anim.js | config 里有吗 |
|---|---|---|---|
| topbar | `translateY(-35px)` :313 | `-35 → 0` :64 | 否 |
| bottombar | `translateY(35px)` :314 | `35 → 0` :65 | 否 |
| sidebar | `translateX(-171px)` :315 | `-171 → 0` :66 | 否 |
| mainpanel | `translateX(785px)` :316 | `785 → 0` :67 | 否 |
| mainpanelhdr | `translateY(-35px)` :318 | `-35 → 0` :86 | 否 |
| userpanel | `translateY(55px)` :319 | `55 → 0` :95 | 否 |
| search | `translateY(-25px)` :320 | `-25 → 0` :77 | 否 |
| sidebar-btn | `translateX(-157.5px)` :321 | `BTN=157.5` :80 | 否 |
| sidebar 高度 | — | `460px` 硬编码 :57,89 | 部分（目标值走 config，起点不走） |
| mainpanel top/height | — | `40px`/`460px` 硬编码 :58 | 部分 |

**后果**：只改 `config.js` 的 `sidebar.w` 或画布尺寸，动画起点不会跟着变——面板会从画面中间开始滑。

`#ulx-canvas` 的 `960px`/`540px` 同样在 `vars.css:31-32` 与 `config.js:24-25` 各写一份。

---

## 5. 接入 4.x 的缺口

### 5.1 桥：契约已实测验证（阻断级）

以本机 `garrysmod/lua/` 下的引擎实现为准：

| 能力 | API | 出处 | 实测 |
|---|---|---|---|
| Lua 向 JS 暴露具名函数 | `PANEL:AddFunction(obj, funcname, func)` → JS 得 `window[obj][funcname]` | `lua/vgui/dhtml.lua:140` | 通过 |
| Lua 推 JS | `PANEL:QueueJavascript(js)` / `RunJavascript(js)` | `dhtml.lua:46` / `:28` | 通过 |
| 队列何时 flush | 只在 `!IsLoading()` 时 | `dhtml.lua:24` | — |
| 官方注入时机 | `PANEL:OnDocumentReady(url)` | `dhtml.lua:177` | — |
| JS 执行任意 Lua | `console.log("RUNLUA:" .. lua)` | `lua.js:8`、`dhtml.lua:102` | 通过 |
| **前提** | `SetAllowLua(true)`，默认 `false` | `dhtml.lua:10` | 已验证 |
| 引擎内检测 | `navigator.userAgent.indexOf("Valve Source Client") != -1` | 自带 `html/js/menu/common.js:4` | UA 含该令牌 |
| 本地资源 | `asset://garrysmod/...` | wiki DHTML 页 | 通过 |

**被删的 `bridge.js`（82 行）在此契约下有三处硬错**：

1. 探测 `window.gmod.Send` —— 引擎不提供。`gmod` 是 `AddFunction` 注册的**具名函数集合**，没有通用 `Send`。
2. `setupReceive()` 只在 `typeof window.gmod === 'undefined'` 时创建对象并挂 `Receive`。游戏里 `gmod` 往往已存在 → `window.gmod.Receive` **永不注册** → Lua 侧 `QueueJavascript("gmod.Receive(...)")` 直接抛 `attempt to call method 'Receive' (a nil value)`。
3. 用 `window.gmod` 做环境探测 —— 应改用 userAgent。

结论：`bridge.js` 只能当骨架参考，API 层必须重写。

### 5.2 无缩放适配（阻断级）

`vars.css:17-19` 把 `html, body` 锁死 `960px × 540px`，全仓 `scale`/`transform-origin` 0 命中。实测见 2.4：面板不是 960×540 就出现死区。

需要一个外层缩放容器，并决定缩放基准（`PLAN.md` 的 0.67~1.0 区间是否仍适用）。

### 5.3 画布不透明（已实测确认）

`config.color.canvasBg = '#dae8fc'`，像素采样证实 960×540 区域被精确涂满。`html,body` 虽是 `transparent`，但 canvas 这层不透明——**游戏里是一块不透明的浅蓝大板**。要做悬浮面板观感，canvas 必须透明，只留各面板自身底色。

### 5.4 交互层为零

`addEventListener` / `onclick` 在 `src/` 里 0 命中。6 个 `.sidebar-btn` 是空 `div`（`config.sidebarBtns.labels` 全空），搜索框无绑定，窗口控制点无绑定。

### 5.5 中文字体：实测无问题

`font.family` 没有中文字体兜底，但 GMod CEF 的系统回退让中文正常渲染（见 2.2 截图）。**这一条从风险降为观察项**，正式版建议仍显式补 `"Microsoft YaHei"` 以免换机器后走样。

### 5.6 动画计数器是魔法常数

`anim.js:60`：

```js
var total = 4 + (search?1:0) + btns.length + (mainpanelhdr?1:0) + (userpanel?1:0) + 5;
```

那个 `+5` 隐式对应 5 处未在公式里体现的动画。当前 18 == 18，**算对了**；但任何增减都会静默失配、不报错。而 `onAllComplete` 正是将来"通知 Lua 面板已就绪"的挂载点。

---

## 6. Git 考古：被删的 4,345 行值不值得捞

### 6.1 事件

```
14e89fe | 2026-07-09 | 删除旧src目录, 准备完全重构
```

一次性删除 24 个跟踪文件。仓库历史 182 次提交、95 条历史路径，当前跟踪 66 条，已消失 29 条（其中 2 条是移动：`src/CODE-REPORT.md`、`src/THEME-PLAN.md` 现位于仓库根）。

### 6.2 清单与价值判断

| 文件 | 删除前行数 | 判断 |
|---|---:|---|
| `src/index.html` | 1085 | 旧的 1440×900 绝对定位界面 → **不捞** |
| `src/js/app.js` | 274 | 模块路由 + 键盘快捷键 + 模态系统 → 值得看 |
| `src/js/commands.js` | 172 | 命令模块：分类 + 实时搜索 + 表格 → **值得捞** |
| `src/js/users.js` | 141 | 用户模块 + 权限组 → **值得捞** |
| `src/js/props.js` | 210 | 道具三级层叠面板 → **值得捞** |
| `src/js/bans.js` | 139 | 封禁列表 + 筛选 + 弹窗 → **值得捞** |
| `src/js/settings.js` | 190 | 服务端/客户端/沙盒三标签 → **值得捞** |
| `src/js/maps.js` | 103 | 地图模块 → **值得捞** |
| `src/js/core.js` | 131 | 事件总线 + DOM 助手 → 值得看 |
| `src/js/bridge.js` | 82 | 桥的桩，API 假设错误 → **只作参考，必须重写** |
| `src/js/theme.js` | 112 | 三主题热切换 → 取决于视觉决策 |
| `src/js/mock-data.js` | 108 | 浏览器 mock → **值得捞** |
| `src/css/base.css` | 170 | reset + 自定义属性 | 
| `src/css/components.css` | 432 | 组件库 → **值得捞** |
| `src/css/layout.css` | 321 | App Shell 网格 → 与绝对定位冲突，按需 |
| `src/css/animations.css` | 161 | 关键帧工具类 → 值得看 |
| `src/css/themes/*.css` | 52/51/55 | 三主题变量表 → 取决于视觉决策 |
| `src/mock/*.json` | 7/29/10/218/92 | 样例数据 → **值得捞** |

**JS 1,662 行 + CSS 1,242 行 + index.html 1,085 行 + mock 356 行 = 4,345 行。**

### 6.3 恢复方式（只读取出）

```sh
git -C "<repo>" show 14e89fe^:src/js/commands.js
git -C "<repo>" ls-tree -r 14e89fe^ --name-only src/
```

真正还原到工作区需要 `git checkout 14e89fe^ -- <paths>`，那一步会写盘，需你确认。

### 6.4 另一座矿：`.history/`

`html布局设计草案/.history/` — **42.26 MB / 2,527 个文件**（VSCode Local History，已被 gitignore）。比 git 更细：

| 文件 | 快照数 | 文件 | 快照数 |
|---|---:|---|---:|
| `vars.css` | 128 | `anim.js` | 83 |
| `app.js` | 30 | `config.js` | 14 |
| `commands.js` | 12 | `inject.js` | 8 |
| `bans.js`/`props.js`/`users.js` | 各 6 | `main.js`/`settings.js` | 各 4 |
| `bridge.js`/`core.js`/`maps.js`/`mock-data.js`/`theme.js` | 各 2 | `layout.css` | 16 |

还含一个 git 历史里从未出现过的 `record.js`。

---

## 7. 老界面 vs 新界面：迁移的真实尺度

| 范围 | 规模 |
|---|---|
| ULX `lua/` 全部 | 123 个文件 / 29,700 行 |
| 客户端 UI `lua/ulx/modules/cl/` | **2,151 行**（`xlib.lua` 1191、`xgui_helpers.lua` 383、`xgui_client.lua` 326、`motdmenu.lua` 243、`uteam.lua` 8） |
| XGUI 面板定义 `lua/ulx/xgui/` | 8 个文件 ≈ 88.5 KB（groups 22.2 / bans 18 / commands 14 / items 14 / maps 8 / ai_bot 7.7 / xgui_core 3.5 / settings 1.1） |

**面板数量对不上**：XGUI 有 7 个功能面板，新界面侧栏只有 6 个按钮槽（`config.sidebarBtns.count = 6`）。加到 7 个还是做分组，需要产品决策。

**ULX 的 DHTML 经验是 0**：`motdmenu.lua`（243 行）是唯一用法，且只用 `SetHTML`(:27,:29) 和 `OpenURL`(:33)——没有 `AddFunction`，没有 `SetAllowLua`，没有 `QueueJavascript`。4.x 的 HTML 面板是这个项目的**第一次**。

**版本号已经动工**：`lua/ulx/shared/ulx4_ext.lua`（132 行）已用 `ULX4_` 前缀注册 hook，内容是后端工具（`ULib.parseTime`、`ULib.table.*`、`ULib.template`、`ULib.cmds.TimeArg`），与界面无耦合。

---

## 8. 风险清单

| 等级 | 事项 | 状态 | 建议 |
|---|---|---|---|
| 高 | 无缩放适配 | **已实测确认** | 外层 `transform: scale()` 容器 |
| 高 | 无桥 | **已实测确认** | 按 5.1 契约重写，别沿用 `bridge.js` 的假设 |
| 中 | JS 一挂全黑 | 本次未触发（rAF 正常、0 报错） | 仍建议让 CSS 默认可见、JS 只做增强；`clearTransforms()` 正是兜底要用的函数，现在还是死代码 |
| 中 | 动画魔数双写 | 确认 | 动画起点改为从 config 推导 |
| 中 | 画布不透明 | **已实测确认** | canvas 底色改透明 |
| 中 | 面板数 6 vs 7 | 确认 | 先定产品决策 |
| 中 | `QueueJavascript` 时机 | 契约已知 | 只挂在 `OnDocumentReady` 后 |
| 低 | 中文字体无显式兜底 | **实测无问题** | 仍建议显式补中文字体 |
| 低 | `btmDateVal` / `animPlayedKey` 死配置 | 确认 | 清理或接上 |
| 低 | `clip` 属性已废弃 | — | Chromium 86 仍支持，无害 |

---

## 9. 建议的推进顺序

1. **补缩放容器**——它决定"面板能不能不止 960×540"，是接入的前置条件。
2. **按 5.1 契约写桥**——两条通道都已在游戏内验证可行，照契约写即可。
3. **做 JS 兜底**（CSS 默认可见 + `clearTransforms` 超时兜底），否则每次调试起点都是黑屏。
4. **补交互层与数据**——结构可从 `14e89fe^` 捞 commands/users/bans/props/maps/settings 六件套。
5. **最后定视觉**——`THEME-PLAN.md` 的三主题映射表已在，落 `vars.css` 即可。

---

## 附录 A：复现命令

| 结论 | 命令 / 位置 |
|---|---|
| CEF 版本（文件） | `(Get-Item '...\bin\libcef.dll').VersionInfo.FileVersion` |
| CEF 版本（页面内） | 探针读 `navigator.userAgent` |
| `asset://` 可用 | `chromium.log` 中的 `asset://garrysmod/html/menu.html` |
| DHTML 契约 | `garrysmod/lua/vgui/dhtml.lua` 的 `:10 :24 :28 :46 :102 :140 :177`；`lua/includes/util/javascript_util.lua:21` |
| 引擎内检测 | `garrysmod/html/js/menu/common.js:4` |
| 删除事件 | `git -C "<repo>" log --all --diff-filter=D --date=short --pretty=format:'%h\|%ad\|%s' --name-only` |
| 取回被删文件 | `git -C "<repo>" show 14e89fe^:src/js/commands.js` |
| 语法风险扫描 | `grep -rn '=>\|\`\|\?\.' src/` → 0 命中 |
| 游戏内驱动 | 写 `data/ultra_ulx_dev_bridge/inbox/<id>.json`，读 `outbox/<id>.json` |

### 本轮新增的工具（都在我的目录，未污染你的仓库）

| 文件 | 用途 |
|---|---|
| `ultra-ulx-4x-体检/ingame/capture-window-dpi.ps1` | **DPI-aware 窗口截图**。必须 DPI-aware，否则 1600×900 的游戏窗口只能抓到 928×551（被系统虚拟化） |
| `ultra-ulx-4x-体检/ingame/crop.ps1` | 按矩形裁剪截图，可整数倍放大 |
| `ultra-ulx-4x-体检/ingame/sample.ps1` | 采样指定像素颜色，用于核对设计色值 |
| `ultra-ulx-4x-体检/ingame/analyze-pixels.ps1` | 统计截图中各颜色占比与目标色包围盒 |

### 隧道工具的两个坑（供你后续自动化参考）

1. **桥自带的 `capture_screen` 抓不到 VGUI/DHTML 面板**。它走 `render.Capture`（`cl_bridge.lua:1001`）且挂在 `PostRender`，而 VGUI 在 `PostRender` 之后才绘制——所以只能抓到 3D 世界 + HUDPaint 层。要看面板必须用窗口级截图。
2. **`mcp-server/capture-gmod-window.ps1` 在 PowerShell 7 下会崩**（`CS1069: System.Drawing.Common` 未引用）。用 `powershell.exe`（5.1）跑正常。

---

## 附录 B：审计边界

**已在游戏内验证**：CEF 版本、`asset://` 解析、脚本执行、动画收尾、rAF、中文字体、画布色值、两条 JS→Lua 通道、960×540 与全屏下的缩放行为、JS 零报错。

**仍未验证**：
- ULX 的 XGUI 面板（Lua/VGUI 那套）与新 HTML 面板的共存/替换策略——本轮没动 ULX 代码。
- 面板尺寸变化时若加上缩放容器，实际观感如何（需要先写代码）。
- 玩家实际连接多人服务器时，客户端 CEF 与 listen host 是否行为一致（本轮是单人 listen server）。
- 性能：`960×540` 面板在全屏 2560×1600 下，CEF 的额外开销未测量。

## 附录 C：本次审计对游戏侧做的改动（可完整回滚）

为了让游戏内实测跑起来，在**游戏目录**（不是你的仓库）加了三处，随时可删：

| 位置 | 内容 |
|---|---|
| `garrysmod/addons/Ultra ULX Dev Tools/` | 从 `_ultra_ulx_backup_20260825` 复制的桥（30 个文件） |
| `garrysmod/addons/zz_ulxproto_test/` | 我的测试插件：`html/ulxproto/`（原型副本）+ `lua/autorun/server/sv_ulxproto_boot.lua`（启动后自动开桥） |
| `garrysmod/addons/Ultra ULX Dev Tools/lua/ultra_ulx_dev_bridge/client/zz_proto_probe.lua` | 可热加载的探针 |

另外：`garrysmod/console.log` 在启动时被我加了 `-condebug`，原文件已备份到 `ultra-ulx-4x-体检/ingame/console.log.bak`（194,428 字节，2026-08-17 那次会话）。

**你的原型仓库和 ULX 源码一行未改。**
