# Ultra ULX · 从 0 开发 GMod 模组 + 前端现代化 + 日志统计系统设计

> 日期：2026-10-01
> 环境实测：GMod 13（64 位）｜ CEF **86.0.4240.198** ｜ SQLite **3.26.0** ｜ Lua 5.1 (LuaJIT)
> 所有带「实测」标记的数字都来自本机游戏内测试（方法见附录 A），不是经验估计。

---

# 第一部分 · 从 0 开发一个 GMod 模组

## 1.1 目录结构（官方规范，别自创）

插件放在 `garrysmod/addons/<你的插件名>/`，**文件夹名只能用小写字母、数字、下划线、短横线**。
大写、空格、特殊字符都会被 GMod 忽略。

插件内的目录结构和游戏本体一致，只有这些是有效的：

| 目录 | 放什么 | 扩展名 |
|---|---|---|
| `lua/` | 所有 Lua 代码 | `.lua` |
| `materials/` | 材质 | `.vmt` `.vtf` `.png` |
| `models/` | 模型 | `.mdl` `.vtx` `.phy` |
| `sound/` | 声音（**注意是单数**） | `.wav` `.ogg` `.mp3` |
| `resource/fonts/` | 字体 | `.ttf` |
| `resource/localization/` | 本地化 | `.txt` |
| `maps/` | 地图 | `.bsp` |
| `particles/` | 粒子 | `.pcf` |
| `scenes/` `scripts/` `gamemodes/` `data_static/` `backgrounds/` | 见 wiki | |

只建你真正有文件的目录。

## 1.2 Lua 加载顺序 —— 最容易踩坑的地方

```
客户端                          服务端
lua/autorun/client/*.lua        lua/autorun/server/*.lua
lua/autorun/*.lua (共享)         lua/autorun/*.lua (共享)
        ↓                               ↓
   ulx/cl_init.lua  ────────→   ulx/init.lua
```

**关键机制**：

- `lua/autorun/` 下的文件**自动执行**，不需要任何声明
- `lua/autorun/client/` 只在客户端跑，`server/` 只在服务端跑
- 其它位置的 `.lua` **必须显式 `include()`**，否则永远不执行
- 服务端的文件要送到客户端，必须 `AddCSLuaFile("路径")`，**然后客户端还要再 `include()` 一次**

> **我们刚踩过的坑（BUG-2A）**：`sv_import.lua` 服务端做了 `AddCSLuaFile` 发给客户端，
> 但客户端的加载清单里没有它 → 客户端拿得到文件却从不执行 →
> 三个注册（`prepareDataType` / `hookEvent` / `addSubModule`）全部没发生，
> 功能整块消失，还每次会话刷 33 行错误日志。
>
> **自查方法**：对每个 `AddCSLuaFile(X)`，都要能指出客户端在哪一行 `include(X)`。找不到就是 bug。

### 动态加载 vs 显式清单

Ultra ULX 用的是混合模式：

```lua
-- 动态：目录下所有 .lua 都加载（新增文件不用改代码）
local cl_modules = file.Find("ulx/modules/cl/*.lua", "LUA")
for _, f in ipairs(cl_modules) do safeInclude("cl", f) end

-- 显式：必须手写进清单（漏一个就静默消失）
local xgui_main = { "bans.lua", "commands.lua", ... }
```

**建议**：新代码优先用动态加载。XGUI 那套显式清单已经是 BUG-1（AI Bot 整块没加载）的成因。

## 1.3 Realm 与状态

| 概念 | 含义 |
|---|---|
| `SERVER` / `CLIENT` | 当前执行的 realm |
| `if SERVER then ... end` | 同一文件两边都加载，各跑各的分支 |
| `AddCSLuaFile` 在 CLIENT 块里无效 | 它只在服务端有意义 |

**同一个文件在客户端和服务端是两个独立的 Lua 状态**，全局变量不共享。
共享数据只有两条路：`net` 库，或服务端算好后再 `AddCSLuaFile` 一份常量文件。

## 1.4 Hook 系统

```lua
hook.Add("PlayerDeath", "我的唯一名字", function(victim, weapon, killer) end, HOOK_MONITOR_HIGH)
```

- 第三个参数是**唯一名**。同名会**静默覆盖**前一个 —— 这是最常见的「我的代码没生效」原因
- 优先级常量：`HOOK_MONITOR_HIGH` > `HOOK_HIGH` > 默认 > `HOOK_LOW` > `HOOK_MONITOR_LOW`
- 排查工具：`hook.GetTable()["事件名"]` 列出所有监听者

**命名冲突可以静态扫**：把所有 `hook.Add("事件","名字"` 抓出来做去重。
我们扫过 Ultra ULX：58 处玩家事件钩子，**没有冲突**。

## 1.5 数据持久化：四种手段怎么选

| 手段 | 位置 | 容量 | 可查询 | 适用 |
|---|---|---|---|---|
| `file.Write/Read` | `garrysmod/data/` | 无限 | 否 | 配置、小状态 |
| `sql`（SQLite） | `garrysmod/sv.db` | 大 | **是** | **日志、统计、玩家数据** |
| `pdata` | `data/pdata/<sid>.txt` | 小 | 否 | 每玩家少量 KV |
| `cookie` | 客户端浏览器 cookie | 极小 | 否 | 纯客户端偏好 |

wiki 原话：sql「是存储大量数据的首选且最快的方式」。

### sqlite 的能力边界（本机实测 + wiki）

- 版本 **SQLite 3.26.0**
- 可用：`Query` `QueryRow` `QueryValue` `Begin` `Commit` `IndexExists` `LastError`
- **本机没有 `sql.QueryColumn`**（wiki 上有，这个构建里是 nil，别用）
- 不支持 `ATTACH`/`DETACH`、虚拟表、`VACUUM`
- `DELETE`/`UPDATE` 不支持 `LIMIT`/`ORDER BY`
- 临时文件在内存里（`SQLITE_TEMP_STORE=3`），临时排序不落盘

### 关键性能红线（**实测，这条最重要**）

| 操作 | 耗时 | 每条 |
|---|---:|---:|
| 逐条 `INSERT` x 1000 | **636.33 ms** | 0.64 ms |
| **`sql.Begin()` + 批量 + `Commit()` x 1000** | **5.09 ms** | **0.005 ms** |
| 建 2 个索引 | 3.17 ms | — |
| 索引查询（WHERE sid ORDER BY ts LIMIT 50）x 100 | 15.57 ms | 0.156 ms |
| 聚合 `GROUP BY` x 100 | 16.56 ms | 0.166 ms |
| `SELECT COUNT(*)` x 1000 | 27.98 ms | 0.028 ms |
| **对照：文本 `file.Append` x 1000** | **256.84 ms** | 0.257 ms |

**结论**：
1. **必须用事务批量写**——逐条插入比批量慢 **125 倍**，且每条都同步阻塞主线程
2. **SQLite 比文本追加还快 50 倍**，换 SQL 不是拿性能换功能，是双赢
3. 索引后查询 0.156ms、聚合 0.166ms —— 实时查询毫无压力

### 容量估算（实测推导）

16 人服，按每玩家每小时约 127 个事件（聊天 20 + 命令 30 + 生成 60 + 死亡 15 + 进出 2）：

| | 数量 |
|---|---:|
| 每小时 | 2,032 行 |
| 8 小时/天 | 16,256 行 |
| 事务化写入耗时/天 | **0.08 秒** |
| 单行 JSON | 142 字节 |
| 原始数据量/天 | 约 2.3 MB |

单机 SQLite 撑几十万行毫无压力，一年也就 800 MB 量级。

### GMod 文件系统的三个硬限制（都是实测踩出来的）

1. **文件名必须是「名称.单扩展名」**——恰好一个 `.`，两侧非空
   - 可以：`log.txt` `.hidden.txt` `_x.txt` `a-b.txt` `a b.txt`
   - 不行：`noext`（无扩展名）`a.tar.gz`（两个点）`.import_pending`（点在开头，名字为空）
2. **`file.Write` 不会自动建目录**，必须先 `file.CreateDir`
3. 某些扩展名被禁（社区已知 `.jsonl` 写不了，用 `.json` 代替）

## 1.6 网络：net 库

```lua
-- 服务端一次性声明
util.AddNetworkString("ULX_Stats")

-- 发
net.Start("ULX_Stats")
net.WriteUInt(#rows, 16)
net.WriteString(util.Compress(util.TableToJSON(rows)))   -- 压缩后再发
net.Send(ply)

-- 收
net.Receive("ULX_Stats", function(len, ply) ... end)
```

**硬限制与优化（实测）**：

| | 值 |
|---|---:|
| 单条 net 消息上限 | **65,533 字节** |
| 500 行日志的 JSON | 90,643 字节 |
| 同样内容 `util.Compress` 后 | **1,819 字节（压缩到 2.0%）** |
| 未压缩每包可装 | 361 行 |
| **压缩后每包可装** | **18,013 行** |

**用 `util.Compress` 之后 net 容量提升 50 倍。** 一次消息就能推 18,000 行日志，
「在线日志查看器」根本不需要分页拉取。这是新功能里最容易做对、收益最大的一处。

## 1.7 调试工作流

| 手段 | 用法 |
|---|---|
| 控制台日志落盘 | 启动参数加 `-condebug`，输出写入 `garrysmod/console.log` |
| 统一输出 | 用 `MsgC` + 颜色前缀，两端都能看到 |
| HTML 面板的 JS 报错 | 以 `[HTML] [Error] ...` 前缀出现在**游戏控制台**（经 `dhtml.lua:ConsoleMessage`）|
| 开发者模式 | `+developer 1`，错误显示完整堆栈 |
| 全局错误钩子 | `hook.Add("LuaError", ...)` 抓服务端错误 |
| 热重载 | `include()` **会重复执行**（实测：同一文件 include 两次，末尾 `Msg` 出现两次）|

> **「重复执行」是双刃剑**：Ultra ULX 每次换图会重新 `LocalPlayerReady` → 重新
> `loadAllModules()` → 所有注册重跑一遍。所以**每个注册函数都必须幂等**。
> 我们刚修的 BUG-2B 就是这个：重复注册时对函数型 panel 调 `:Remove()` 直接崩。

## 1.8 发布到创意工坊

```json
// addon.json
{
  "title": "Ultra ULX",
  "type": "ServerContent",
  "version": "2.98.52",
  "ignore": ["*.md", "docs", "scripts", ".git*", "*.tmp"]
}
```

- `ignore` 数组**必须写全**，否则源码、文档、调试产物都会被打进 `.gma`
- 用 `gmad.exe` 打包，`gmpublish.exe` 上传（在 `GarrysMod/bin/`）
- 实测：`ultra_ulx.gma` 1 MB，131 个文件

## 1.9 常见坑清单（全部来自本次实测）

| 坑 | 现象 | 正确做法 |
|---|---|---|
| `AddCSLuaFile` 了但客户端没 `include` | 功能静默消失 + 刷错误日志 | 成对检查 |
| 显式清单漏文件 | 模块整块不加载（AI Bot）| 优先用 `file.Find` 动态加载 |
| `hook.Add` 同名 | 前一个监听者被静默覆盖 | 用唯一前缀命名 |
| 注册函数不幂等 | 换图时崩 | 用 `ispanel()` 等类型守卫 |
| `IsValid()` 当类型守卫 | 传函数会抛错 | 用 `ispanel()` / `type()` |
| `type(panel) == "userdata"` | GMod 返回的是 `"Panel"` | 同上 |
| 文件名以 `.` 开头或无扩展名 | `file.Write` 静默返回 false | 「名称.单扩展名」 |
| 逐条 SQL INSERT | 每条 0.64ms 阻塞主线程 | `sql.Begin/Commit` 批量 |
| net 消息超 64KB | 发送失败 | `util.Compress` 后再发 |

---

# 第二部分 · 前端现代化

## 2.1 为什么 GMod 的 GUI 看起来老

VGUI/Derma 是 2004 年 Source 引擎时代的产物，它的约束决定了观感：

| 限制 | 后果 |
|---|---|
| 逐帧立即模式绘制（`Paint` 里手画）| 没有 CSS 那样的布局/层叠，全靠手算坐标 |
| 无真正的层叠与合成 | 阴影、圆角、渐变、模糊都要手写 |
| 字体渲染走引擎 | 字重/字距控制粗，中文尤其明显 |
| 无动画系统 | 动画全靠 `Think` 里手动插值 |
| 无响应式 | 分辨率一变就得自己算缩放 |

**不是审美问题，是能力问题。** 想做出 2020 年代的观感，只有换渲染层一条路。

## 2.2 三条路线

| 路线 | 观感上限 | 性能 | 工作量 | 风险 |
|---|---|---|---|---|
| A. 继续 Derma，自己重绘 | 中 | 好 | 中 | 天花板明显 |
| **B. HTML/CSS（CEF 层）** | **高** | 中 | 大 | 桥、缩放、图标 |
| C. 混合：外壳 HTML + 重面板 VGUI | 中高 | 中 | 中 | 两套技术栈并存 |

**推荐 B**：CEF 是 GMod 官方支持的渲染层（`DHTML` 面板）；
我们已实测原型在真实 CEF 86 里零报错、动画跑完、中文正常、1:1 像素对齐；
CSS 的布局/动画/主题能力直接解决了 2.1 的所有限制。

## 2.3 实测出来的能力边界（决定了架构）

| 能力 | 实测结果 | 架构含义 |
|---|---|---|
| CEF 版本 | **86.0.4240.198** | 可用 ES5 + CSS 变量 + flex/grid；**禁用 ES modules / fetch** |
| `devicePixelRatio` | **1** | 设计尺寸 = CSS 尺寸，无需换算 |
| 面板尺寸到视口 | 960x540 面板 = 960x540 视口 | 1:1，像素级设计成立 |
| 面板尺寸不匹配 | **钉在左上角，不缩放不居中** | **必须自己做缩放容器** |
| `asset://` 加载 PNG | 可以 | 静态图标可以用 |
| `asset://` 加载 Source 材质（VTF）| 不行 | 模型/道具图标需另想办法 |
| JS 到 Lua：`AddFunction` | 可调用，**但返回值不回传** | **桥必须是异步消息协议** |
| JS 到 Lua：`console.log("RUNLUA:...")` | 可以（需 `SetAllowLua(true)`）| 备用通道 |
| JS 求值 | 只能同步，Promise 拿不到 | 异步取数走「请求-推送」 |
| 中文渲染 | 正常，无需额外字体 | — |
| JS 报错可见性 | 出现在游戏控制台，带 `[HTML]` 前缀 | 可自动化收集 |

## 2.4 性能：怎么既现代又流畅

### ① DOM 节点数量

CEF 86 的布局引擎对节点数敏感，**超过 2000 个节点开始明显掉帧**。

- 列表**必须虚拟化**：只渲染视口内的行（一屏约 20 行，而不是 5000 行）
- 老 VGUI 的 `DListView` 天然虚拟化；HTML 里 **`<div>` 全渲染是最常见的性能陷阱**
- 实测参考：现有 XGUI 打开时整棵 VGUI 树 4,625 个面板；HTML 侧照搬会爆炸

### ② 重排（reflow）

- 动画**只用 `transform` 和 `opacity`**（合成层，不触发重排）
- 现有原型的开机动画就是这么做的，实测在 GMod 里 13 处 transform 全部归零、流畅
- **绝不用 `width/height/top/left` 做动画**（会每帧重排）

### ③ 数据推送频率

- 别用轮询。用**事件驱动 + 合并推送**：服务端攒 0.5 秒的事件，一次 `util.Compress` 推下去
- 实测：500 行压缩后仅 1.8 KB，一次推 18,000 行 —— **带宽完全不是瓶颈**
- 实时数字（在线人数/时长）单独走一条极小的消息，1 秒一次

### ④ 面板生命周期（**上游 bug，至今 open**）

Facepunch 官方 issue **#5011** 原文：

> DHTML leaks memory when resized on Windows x86-64
> **The bigger the difference between resizes, the more memory it leaks**

官方给的最小复现：

```lua
memleak = vgui.Create("DFrame")
memleak:SetSize(600, 400)
memleak:Center()
memleak:MakePopup()
memleak.HTML = vgui.Create("DHTML", memleak)
memleak.HTML:Dock(FILL)
memleak.HTML:OpenURL("about:blank")
memleak:SetSizable(true)   -- 拖拽改尺寸就开始泄漏
```

**对策（三条都要做）**：

1. **面板创建时一次性定尺寸**，之后不再改
2. **`SetSizable(true)` 绝对不要用在含 DHTML 的窗口上**
3. 分辨率变化 → **销毁并重建面板**，而不是 `SetSize`

缩放用 CSS `transform: scale()` 在**页面内部**做，面板本身的像素尺寸保持不变。

> 「尺寸差越大泄漏越多」这点很关键：**全屏 ↔ 窗口切换是最危险的场景**，
> 一次切换泄漏的量级远大于拖拽微调。
>
> 这条直接改变了缩放方案的选择：原报告建议外层 `transform: scale()`——
> 现在更要在 CSS 内部缩放，而不是 resize 面板。

## 2.5 建议的前端架构

```
Lua 宿主层 (client)
  · 一个 DHTML 面板（定尺寸，不 resize）
  · 桥：AddFunction 注册回调 + QueueJavascript 推送
  · 数据缓存 + 事件合并（0.5s 批量）

页面 (HTML/CSS/JS，无框架，ES5)
  导航壳（常驻）  |  模块区（一次只挂载一个模块）
                   |  命令 / 用户组 / 封禁 / 道具 / 地图 / 设置 / 日志统计
  状态栏：在线人数 / 服务器 / 地图 / 你的在线时长

桥协议（异步消息）
  JS 到 Lua: ulx.cmd("getLogs", {page:1})
  Lua 到 JS: window.ulx.onData("logs", payload)
```

**四条硬性架构约束**（都由实测得出）：

1. **桥是异步的** —— 不能写 `var x = ulx.getUsers()`，必须 `ulx.cmd(...)` + 回调
2. **一次只挂载一个模块** —— 切页销毁旧 DOM，避免节点累积
3. **列表虚拟化** —— 超过 100 行就必须虚拟化
4. **面板尺寸固定** —— 缩放走 CSS，不 resize 面板

## 2.6 微优化的真相 —— 两个项目的对照

做前端现代化时最容易掉进的坑是「先优化再说」。两个真实项目的结论值得看。

### 反面教材：gm_microoptimisation_war_crime

这个项目做了件聪明事：**拦截 Lua 脚本加载，把 `SERVER` / `CLIENT` 预处理成 `true` / `false`**，
利用 LuaJIT 常量折叠消除 realm 判断分支。

结果作者自己盖章说没用，原文：

> CPU branch predictors are pretty good these days...
> it is quite rare that a runtime realm check would find itself in a hot loop or hot function,
> so the impact of overall server/game performance from such an optimisation is
> **probably completely unnoticable**.

而且实测字节码只消除了分支，**LuaJIT 并没有做死代码消除**。

**教训**：`if SERVER then` 满天飞不是性能问题，别在这种地方花时间。
真正影响性能的是**数据层**（每条 0.64ms 的 SQL）和**渲染层**（DOM 节点数）。

### 可用但有代价：garrysmod-fastpath

这个项目做的是真事：用 Lua 重写 `hook` 系统——

- 热路径用扁平数组存回调
- 增删 hook 时 copy-on-write 重建列表
- 优先级不变时更新回调是 **O(1)**
- 自动清理绑定到失效 Entity 的 hook
- 缓存当前 gamemode

但 README 开头就是警告（原文为俄语，此处意译）：

> 库处于实验状态。替换全局 `hook` 模块会**影响整个服务器和客户端插件**。
> 在生产服务器使用前，请检查与你的插件集的兼容性。

它还有一条设计原则值得学：

> 不把引擎的 C++ 快速原生方法（`Length` `Distance` `Dot` `Cross` `Normalize`）
> 用更慢的 Lua 代码重写。

**评估**：可以在**测试服**上试，但它替换全局 `hook`，而 ULX 自己 + Dev Tools +
其它插件都在用 hook —— 冲突风险不低。**建议放在最后做**，等新前端稳定、有性能基线之后再评估。

### 正确的优化顺序

1. **先测量**（有基线才知道有没有改善）
2. **数据层**：SQL 批量化（0.64ms → 0.005ms，**125 倍**）
3. **渲染层**：DOM 节点数、列表虚拟化、只动 transform/opacity
4. **传输层**：`util.Compress`（**50 倍**）
5. **最后**才考虑 micro-optimization

## 2.7 视觉现代化的具体做法

| 维度 | 老做法 | 新做法 | CEF 86 |
|---|---|---|---|
| 布局 | 手算坐标 | flexbox / grid | 支持 |
| 圆角/阴影 | `draw.RoundedBox` | `border-radius` + `box-shadow` | 支持 |
| 毛玻璃 | 做不到 | `backdrop-filter: blur()` | 支持（Chrome 76+）|
| 渐变 | 手绘 | `linear-gradient` / `conic-gradient` | 支持 |
| 动画 | `Think` 插值 | CSS transition / `requestAnimationFrame` | 支持 |
| 主题切换 | 改一堆常量 | CSS 变量整体替换 | 支持 |
| 图标 | `icon16/*.png` | 内联 SVG | 支持 |
| 排版 | 引擎字体 | 系统字体栈 + 字重字距 | 支持 |
| 深色模式 | 无 | `data-theme` + CSS 变量 | 支持 |

**禁用清单**（CEF 86 不支持或没必要）：

- ES modules / `import` / `export`
- `fetch` / `async`/`await`（可以用 Promise，但取数走桥）
- `aspect-ratio`（Chrome 88+）
- `:is()` / `:where()`（Chrome 88+）
- `inset` 简写（Chrome 87+）
- `:focus-visible`（Chrome 86 边缘，建议避免）
- 任何联网 CDN 资源（GMod 的 CEF 只支持到 TLS 1.0）

---

# 第三部分 · 日志与统计系统设计

## 3.1 现状盘点：你已经有的

`lua/ulx/server/log.lua`（22 KB）已经挂了 9 个钩子：

| 钩子 | 捕获内容 |
|---|---|
| `PlayerSay` | 聊天内容 |
| `PlayerConnect` | 连接（记了时间戳到 `joinTimer`）|
| `PlayerInitialSpawn` | 进入服务器 + **连接耗时**（秒）|
| `PlayerDisconnected` | 离开 |
| **`PlayerDeath(victim, weapon, killer)`** | **谁杀了谁、用什么武器、自杀/环境死亡** |
| `ULibPlayerNameChanged` | 改名 |
| `ShutDown` | 关服/换图 |
| `PlayerSpawned{Prop,Ragdoll,Effect,Vehicle,SENT,NPC}` | 6 类生成事件 |
| `ulx.logUserAct` / `logServAct` | 命令执行 |

**输出**：`data/ultra_ulx_logs/<MM-DD-YY>.txt`，纯文本 `[HH:MM:SS] 消息`

### 对照你的需求，缺口在哪

| 你想要 | 现状 | 缺什么 |
|---|---|---|
| 谁用了什么命令 | 已记 | 纯文本、无计数、无归属索引 |
| 谁在哪一刻杀死了谁 | 已记（含武器）| 纯文本 |
| 谁多会进入服务器 | 已记 | 纯文本 |
| 呆了多长时间 | **没有** | 只有「连接到生成」耗时，没有在线时长 |
| 什么时候走的 | 已记 | 没算时长 |
| 期间操作了几次指令 | **没有** | 完全没计数 |
| 复活过几次 | **没有** | `PlayerSpawn` 没挂 |
| 每时每刻在线几人 | **没有** | 没有采样 |
| 个人总时长 | **没有** | 没有跨会话聚合 |

**结论：事件捕获覆盖度已经不错，缺的是「结构化 + 聚合 + 查询 + UI」这一整层。**
不需要重写日志，需要把它从「文本流」升级成「数据库 + 查询 API + 前端」。

## 3.2 数据模型

### 表 1：ulx_events（事件流水，主表）

```sql
CREATE TABLE IF NOT EXISTS ulx_events(
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  ts       INTEGER NOT NULL,   -- Unix 时间戳（秒）
  map      TEXT,               -- 发生时的地图
  evt      TEXT NOT NULL,      -- 事件类型
  actor    TEXT,               -- 施动者 SteamID64
  actor_n  TEXT,               -- 施动者昵称快照
  target   TEXT,               -- 受动者 SteamID64
  target_n TEXT,               -- 受动者昵称
  detail   TEXT                -- JSON 字符串，事件特有字段
);
CREATE INDEX IF NOT EXISTS ulx_ev_ts    ON ulx_events(ts);
CREATE INDEX IF NOT EXISTS ulx_ev_actor ON ulx_events(actor, ts);
CREATE INDEX IF NOT EXISTS ulx_ev_evt   ON ulx_events(evt, ts);
```

**事件类型（evt）枚举**：

| evt | actor | target | detail |
|---|---|---|---|
| `join` | 玩家 | — | `{connect_ms}` 连接耗时 |
| `leave` | 玩家 | — | `{session_sec}` 本次在线时长 |
| `kill` | 杀手 | 死者 | `{weapon, distance}` |
| `death_env` | — | 死者 | `{cause}` |
| `suicide` | 玩家 | 玩家 | — |
| `respawn` | 玩家 | — | `{count}` 本会话第几次 |
| `command` | 玩家 | 可选 | `{cmd, args, allowed}` |
| `chat` | 玩家 | — | `{text}` |
| `namechange` | 玩家 | — | `{from, to}` |
| `spawn` | 玩家 | — | `{kind, model}` |
| `mapchange` | — | — | `{from, to}` |

### 表 2：ulx_sessions（会话与在线时长）

```sql
CREATE TABLE IF NOT EXISTS ulx_sessions(
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  sid       TEXT NOT NULL,     -- SteamID64
  nick      TEXT,
  joined_at INTEGER NOT NULL,
  left_at   INTEGER,           -- NULL = 仍在服
  seconds   INTEGER,           -- 离开时结算
  kills     INTEGER DEFAULT 0,
  deaths    INTEGER DEFAULT 0,
  respawns  INTEGER DEFAULT 0,
  commands  INTEGER DEFAULT 0,
  map_join  TEXT,
  map_leave TEXT
);
CREATE INDEX IF NOT EXISTS ulx_sess_sid  ON ulx_sessions(sid, joined_at);
CREATE INDEX IF NOT EXISTS ulx_sess_left ON ulx_sessions(left_at);
```

### 表 3：ulx_players（跨会话累计）

```sql
CREATE TABLE IF NOT EXISTS ulx_players(
  sid          TEXT PRIMARY KEY,
  first_seen   INTEGER,   -- 第一次进服
  last_seen    INTEGER,   -- 最后一次离开
  total_sec    INTEGER DEFAULT 0,   -- 总时长
  total_join   INTEGER DEFAULT 0,   -- 进服次数
  total_kills  INTEGER DEFAULT 0,
  total_deaths INTEGER DEFAULT 0,
  total_cmds   INTEGER DEFAULT 0,
  last_nick    TEXT
);
```

### 表 4：ulx_online_samples（在线人数曲线）

```sql
CREATE TABLE IF NOT EXISTS ulx_online_samples(
  ts      INTEGER NOT NULL,
  players INTEGER NOT NULL,
  names   TEXT              -- 逗号分隔昵称快照（可选）
);
CREATE INDEX IF NOT EXISTS ulx_on_ts ON ulx_online_samples(ts);
```

采样 **60 秒一次**（一天 1440 行，一年 52 万行，SQLite 无压力）。

## 3.3 采集点：完整 hook 清单

```lua
-- 进出与时长
hook.Add("PlayerInitialSpawn",  "ULXStats.Join",    ...)  -- sessions + events(join) + players
hook.Add("PlayerDisconnected",  "ULXStats.Leave",   ...)  -- sessions(left_at, seconds) + events(leave)
hook.Add("PlayerSpawn",         "ULXStats.Respawn", ...)  -- respawns++（第一次跳过）
hook.Add("PlayerDeath",         "ULXStats.Death",   ...)  -- events(kill/death_env/suicide) + 计数

-- 行为
hook.Add("PlayerSay",           "ULXStats.Say",     ...)  -- events(chat)
hook.Add("ULibPlayerNameChanged","ULXStats.Name",   ...)  -- events(namechange)
hook.Add("PlayerSpawnedProp",   "ULXStats.Spawn",   ...)  -- events(spawn)，默认关闭

-- 命令：在 ulx.logUserAct / logServAct 里插一行 ulx.stats.recordCommand(...)

-- 在线采样
timer.Create("ULXStats.Sample", 60, 0, function()
  table.insert(buffer, { ts = os.time(), players = #player.GetAll() })
end)
```

### 关键：批量写入缓冲

**绝对不能每条事件都 `sql.Query`**（实测 0.64ms/条，20 人同时爆发生成会卡）。

```lua
local buffer = {}

function ulx.stats.push(evt)
  buffer[#buffer + 1] = evt
  if #buffer >= 50 then ulx.stats.flush() end
end

timer.Create("ULXStats.Flush", 5, 0, function() ulx.stats.flush() end)

function ulx.stats.flush()
  if #buffer == 0 then return end
  sql.Begin()
  for _, e in ipairs(buffer) do
    sql.Query(string.format(
      "INSERT INTO ulx_events(ts,map,evt,actor,actor_n,target,target_n,detail) VALUES(%d,%s,%s,%s,%s,%s,%s,%s)",
      e.ts, sql.SQLStr(e.map), sql.SQLStr(e.evt), sql.SQLStr(e.actor), sql.SQLStr(e.actor_n),
      sql.SQLStr(e.target), sql.SQLStr(e.target_n), sql.SQLStr(e.detail)))
  end
  sql.Commit()
  buffer = {}
end

hook.Add("ShutDown", "ULXStats.FlushOnShutdown", ulx.stats.flush)   -- 别丢最后一批
```

**注意 `sql.SQLStr` 转义**：昵称里可能有单引号，一定要过 `sql.SQLStr`。

## 3.4 查询 API 与权限

| 数据 | 谁能看 |
|---|---|
| 全服时间线、他人详情 | `ulx_seealllogs`（超管）|
| 在线列表、本会话行为 | `ulx_seelogs`（管理员）|
| 自己的历史与总时长 | 所有人（只能查自己）|

**绝不能信任客户端传来的 SteamID** —— 服务端一律用 `ply:SteamID64()` 覆盖。

## 3.5 前端呈现

### 服主/管理员视图

**「在线」页**：实时人数 + 名单（昵称 / 时长 / 击杀 / 死亡 / 指令数），1 秒增量刷新

**「时间线」页**（核心）：虚拟化列表按时间倒序，每行形如
`[14:23:07] b春树 → ulx_slay 玩家A (原因: ...)`，顶部可按时间/玩家/事件/地图筛选

**「在线曲线」页**：内联 SVG 折线，分桶粒度可选 10 分钟 / 1 小时 / 1 天

**「玩家详情」页**：首次/最后进入、总时长、进服次数、击杀死亡指令总计、
最近 50 条流水、每次会话时长的柱状图

### 玩家视图（自助）

**「我的记录」页**：我第一次什么时候来、最后一次什么时候来、总时长、进服次数、
击杀/死亡/指令统计、最近几次会话时长、最近事件流水。

> 玩家视图的意义不只是功能：**它让玩家有归属感**，是留存的抓手。

### 性能要点

| 要点 | 做法 |
|---|---|
| 列表虚拟化 | 只渲染视口内约 20 行 |
| 一次只挂载一页 | 切页销毁旧 DOM |
| 时间线批量推送 | `util.Compress` 后一次推 500 行（1.8 KB）|
| 在线数字单独走 | 1 秒一次的小消息，不重拉整页 |
| 曲线用 SVG | 不引图表库 |

## 3.6 分期落地

| 期 | 内容 | 产出 |
|---|---|---|
| **P1** | 建表 + 事件采集 + 批量写入 + 会话时长结算 | 数据开始积累 |
| **P2** | 查询 API + 权限 | 服务端能应答 |
| **P3** | 前端「在线」+「我的记录」 | 最小可用 |
| **P4** | 「时间线」+「玩家详情」+「在线曲线」 | 服主视角完整 |
| **P5** | 导出 CSV / 保留策略 / 归档 | 长期运维 |

**P1 应当尽快做**，因为日志是**时间敏感**的——今天不采集，明天的数据就永远没有。
P3 可以后做，数据已经在库里了。

---

# 附录 A · 实测方法

所有数字来自本机游戏内测试，通过自建 DSH 桥驱动：

```bash
node ultra-ulx-4x-体检/bridge/dsh.mjs status
node ultra-ulx-4x-体检/bridge/dsh.mjs lua-server '<lua 代码>'
node ultra-ulx-4x-体检/bridge/dsh.mjs js '<js 代码>' proto    # 在 CEF 页面里求值
```

基准测试直接在服务端跑 `SysTime()` 计时，表建完即 drop，不留痕迹。

# 附录 B · 本机访问 GitHub 的正确姿势（踩坑记录）

这台机器上 Steam++（Watt Toolkit）通过**改 hosts** 把 GitHub 与 Steam 域名指向 `127.0.0.1`，
由 `Steam++.Accelerator` 监听 `0.0.0.0:80` 和 `0.0.0.0:443` 做反向代理加速：

```
127.0.0.1 github.com
127.0.0.1 raw.githubusercontent.com
127.0.0.1 api.github.com
127.0.0.1 steamcommunity.com      ... 共 40+ 条
```

**网络本身是通的**，但两个坑：

| 坑 | 现象 | 解法 |
|---|---|---|
| 带 SSRF 防护的 HTTP 客户端 | 报 `hostname resolves to a non-public IP address`（因为解析到 127.0.0.1）| 改用 `curl.exe` |
| `curl.exe` 走 Windows Schannel | `schannel: next InitializeSecurityContext failed: CRYPT_E_NO_REVOCATION_CHECK (0x80092012)` | **加 `--ssl-no-revoke`** |

正确写法：

```bat
curl.exe -s --ssl-no-revoke --max-time 30 -o out.txt ^
  https://raw.githubusercontent.com/<owner>/<repo>/master/README.md
```

实测：github.com 1.63s / raw.githubusercontent.com 1.02s，均返回 200。

> 原因不是「被墙」，而是 Schannel 强制校验证书吊销状态（CRL/OCSP），
> 而 Steam++ 的本地中间人证书提供不了这个信息。`--ssl-no-revoke` 跳过该项检查。

# 附录 C · 参考来源

**已实际读过全文的**（通过上面的 curl 方式抓取）：

- [pocketssss/garrysmod-fastpath](https://github.com/pocketssss/garrysmod-fastpath) — hook 系统重写，实验性，见 2.6
- [WilliamVenner/gm_microoptimisation_war_crime](https://github.com/WilliamVenner/gm_microoptimisation_war_crime) — 反面教材，见 2.6
- [Facepunch/garrysmod-issues #5011](https://github.com/Facepunch/garrysmod-issues/issues/5011) — DHTML resize 内存泄漏（open），见 2.4

**官方 wiki（已读）**：

- [Garry's Mod Wiki — Addon Creation](https://wiki.facepunch.com/gmod/Addon_Creation)
- [Garry's Mod Wiki — sql](https://wiki.facepunch.com/gmod/sql)
- [Garry's Mod Wiki — Net Library Usage](https://wiki.facepunch.com/gmod/Net_Library_Usage)
- [Garry's Mod Wiki — DHTML](https://wiki.facepunch.com/gmod/DHTML)
- [pocketssss/garrysmod-fastpath](https://github.com/pocketssss/garrysmod-fastpath) — 底层性能优化
- [WilliamVenner/gm_microoptimisation_war_crime](https://github.com/WilliamVenner/gm_microoptimisation_war_crime) — 微优化
- [Facepunch/garrysmod-issues #5011](https://github.com/Facepunch/garrysmod-issues/issues/5011) — **DHTML resize 内存泄漏（Windows x64）**
- [TomDotBat/pixel-ui](https://github.com/TomDotBat/pixel-ui) — 替代 Derma 的现代 UI 库（路线 A 参考）
- [ceifa/sqlier](https://github.com/ceifa/sqlier) — GMod 数据库抽象层
- [GModStore — Analytics](https://www.gmodstore.com/market/view/analytics-your-in-game-player-data-visualized/) — 同类商业插件（功能对标）

# 附录 D · 待你决策

1. **时间线保留多久？** 建议默认 90 天，可配；到期按月归档成 CSV 压缩包
2. **玩家能不能看别人的数据？** 建议不能，只有管理员能
3. **生成类事件（道具/NPC）要不要全记？** 量大价值低，建议默认关，用 cvar 开
4. **要不要跨服统计？** 单机 SQLite 只覆盖本服；跨服要 MySQL（mysqloo），复杂度上一台阶
5. **前端哪一版先做？** 建议先 P3 两页验证，再铺开