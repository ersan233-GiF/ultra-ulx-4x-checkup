# DSH Bridge — 给 AI 用的 GMod 全功能调试桥

自建的替代品，针对 `Ultra ULX Dev Tools` 桥的三个不足：动作白名单、无法执行任意 Lua、
以及 `capture_screen` 抓不到 VGUI/DHTML 面板。

## 装了什么

| 位置 | 内容 |
|---|---|
| `garrysmod/addons/zz_dsh_bridge/` | 插件本体（1 shared + 1 server + 1 client，约 16 KB） |
| `ultra-ulx-4x-体检/bridge/dsh-bridge.mjs` | Node 驱动库 |
| `ultra-ulx-4x-体检/bridge/dsh.mjs` | 命令行入口 |
| `ultra-ulx-4x-体检/ingame/capture-window-dpi.ps1` | DPI-aware 窗口截图（唯一能看见面板的方式） |

## 传输

`garrysmod/data/dsh_bridge/inbox/<id>.json` → `outbox/<id>.json`。服务端每 0.2 秒轮询，
`status.json` 每秒心跳（`age <= 3s` 即存活）。

## 能力

### 服务端动作（10）
`ping` `capabilities` `lua` `console` `lua_file` `errors` `reload_bridge` `client` `players` `map`

### 客户端动作（12，经 `client` 转发）
`ping` `lua` `console` `js` `js_async` `panel` `panels` `vgui_dump` `vgui_find` `console_open` `console_close` `hud`

### 核心：在 CEF 页面里执行 JS 并取回值

```js
import { js } from './dsh-bridge.mjs';
(await js('innerWidth')).data.value              // 960
(await js('[1,null,3]')).data.value              // [1, null, 3]  <- null 保真
(await js('document.title')).data.value          // "Ultra ULX"
(await js('throw new Error("x")')).data.value    // { __error: "x" }
```

求值约定与浏览器控制台一致：**表达式直接写；语句块要显式 `return`**。

```js
await js('40+2')                                  // 42
await js('var s=0; for(var i=1;i<=10;i++) s+=i; return s;')   // 55
await js('var s=0; for(var i=1;i<=10;i++) s+=i; s')           // null（没有 return）
```

页面返回的 JSON **原样透传**，不经过 Lua 编解码，所以 `null`、空对象、空数组、
大数与键序都不会走样。（`lua` 动作的返回值仍走 Lua 表，`null` 无法表达，这是语言限制。）

### 命令行的注意事项

```js
await consoleClient('ulx')                        // 打开 XGUI
await luaClient('RunConsoleCommand("hideconsole")')
await vguiFind('DFrame')                          // DHTML 的 GetClassName() 其实是 "HtmlPanel"
await vguiDump(3)                                 // 整个 VGUI 树
```

## 图标传输（已实测）

```lua
local raw = file.Read("html/loading.png", "GAME")
local b64 = string.gsub(util.Base64Encode(raw), "%s", "")   -- 必须去换行
panel:QueueJavascript("window.__icon = " .. DSH.JsLiteral("data:image/png;base64," .. b64) .. ";")
```

GMod 的 `util.Base64Encode` **每 72 字符插一个换行**（6.4 KB 的图有 118 个），
不处理就会撑破 JS 字符串字面量，图片静默失败。实测 8.5 KB 的 data URL 一次
`QueueJavascript` 可以正常送达。

## 桥的同步边界（重要）

**`AddFunction` 的回调没有返回值。** 实测 num / str / bool / table / json 五种返回类型，
JS 侧拿到的全是 `undefined`。所以：

- 不能写 `var users = ulx.getUsers()`
- 必须写成"JS 发请求 -> Lua 收到 -> Lua 用 `QueueJavascript` 推回结果"

同理，`js` 动作是**同步求值**：`js('somePromise()')` 只会拿到 `{}`。
要测异步必须走 `js_async` + 页面自己调 `__dsh.resolve`。

## 踩过的四个坑（都已修）

1. **`util.TableToJSON` 只吃 table**，传字符串直接抛 `table expected, got string`。
   所以不能用它生成 JS 字符串字面量 —— 见 `DSH.JsLiteral`。
2. **Lua 5.1 里 `gsub("\0", ...)` 的模式被视为空串**，会在每个字符之间插一个替换值。
   逐字节转义可绕开。
3. **`player.GetListenServerHost()` 在本版 GMod 不存在**，要用
   `for _, p in ipairs(player.GetAll()) do if p:IsListenServerHost() then ... end end`。
4. **`AddFunction` 的回调绑定在面板实例上**。热重载 `cl.lua` 后旧面板仍持旧闭包，
   必须关掉重建才能生效。

## 为什么 `capture_screen` 看不见面板

`Ultra ULX Dev Tools` 的 `capture_screen` 走 `render.Capture` 且挂在 `PostRender`，
而 VGUI 在 `PostRender` 之后才绘制 —— 只能抓到 3D 世界与 HUDPaint 层。
窗口级截图才行，且必须 DPI-aware，否则 1600×900 的窗口只会抓到 928×551。
