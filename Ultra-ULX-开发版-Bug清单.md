# Ultra ULX 开发版 · Bug 清单

> 日期：2026-10-01
> 对象：`E:\steam\steamapps\common\GarrysMod\garrysmod\ultra ulx 开发调试目录`
> 版本：2.98.52 ｜ git `main` `9b13a7d`（2026-08-17）｜ 工作区干净（仅 `?? .site-ultra-ulx/`）
> 方法：源码交叉引用分析 + **游戏内实测**（自建 DSH 桥驱动真实运行的开发版代码）

**前提**：游戏原先加载的是创意工坊的 `ultra_ulx.gma`，不是开发目录。本次先用你自己的
`scripts/sync_to_addons.ps1` 把开发目录同步到 `addons/Ultra ULX`（124 个 lua 文件），
确认游戏加载的开发代码后才实测（校验过 `chat.lua` 第 136 行与磁盘逐字一致）。
**以下结论全部基于开发版。**

---

## BUG-1（严重）AI Bot 功能整块从未加载

**现象**：XGUI 里没有 BOT 管理面板。实测 `xgui.modules.tab` 只有 6 项。

**根因**：`ulx/xgui/` 目录**不是**按目录动态加载的（只有 `ulx/modules/{cl,sh,sv}/`、
`ulx/client/`、`ulx/items/` 走 `file.Find` 遍历），必须进显式清单。而两处清单都漏了它：

| 位置 | 缺什么 |
|---|---|
| `lua/ulx/xgui/framework/init.lua:76` | `xgui_main` = 6 个文件，缺 `ai_bot.lua` |
| `lua/ulx/modules/sv/xgui_server.lua:31` | `AddCSLuaFile` 清单 = 7 个文件，缺 `ai_bot.lua`（**多人服客户端拿不到这个文件**） |
| `lua/ulx/modules/sv/xgui_server.lua:49` | `xgui_server` = 7 个文件，缺 `sv_ai_bot.lua` |

**证据**：
- 全仓库检索 `ai_bot.lua` → **0 处引用**
- 游戏内 `xgui.modules.tab` = `["bans","commands","groups","items","maps","settings"]`
- 4 套语言文件都有 `tab_ai_bot_mgmt` / `tab_ai_chat`（en / zh-cn / ru / lzh）

**代价**：`xgui/ai_bot.lua`（202 行）+ `xgui/server/sv_ai_bot.lua`（82 行，注册 5 个
`_xgui_bot_*` 控制台命令）+ 4 语言翻译，全是死代码。

**修复**（3 行）：
```lua
-- framework/init.lua:76
local xgui_main = { "bans.lua", "commands.lua", "groups.lua", "items.lua", "maps.lua", "settings.lua", "ai_bot.lua" }
-- modules/sv/xgui_server.lua:31
local xgui_main = { "bans.lua", "commands.lua", "groups.lua", "items.lua", "maps.lua", "settings.lua", "xgui_core.lua", "ai_bot.lua" }
-- modules/sv/xgui_server.lua:49
local xgui_server = { "sv_bans.lua", "sv_groups.lua", "sv_import.lua", "sv_items.lua", "sv_maps.lua", "sv_sandbox.lua", "sv_settings.lua", "sv_ai_bot.lua" }
```

**附带**：`framework/init.lua:14` 的默认 `moduleOrder` 也只有 6 项。`syncModuleOrder()`
会把未列出的模块追加到末尾，所以补上后会成为第 7 个标签页；要指定位置得同时改 `moduleOrder`。

---

## BUG-2（严重）旧数据导入不可达 + 每次会话刷 33 条错误日志

**现象**：
- 设置面板里**没有「导入旧版数据」**（实测 `xgui.modules.submodule` 无 `import`）
- 每次进游戏固定刷：`XGUI: Attempted to call non-existent type or event to a hook! (importstatus, clear/process/done)` × 11 组 = 33 行

**这是两个缺陷叠加**，只修一个都不行。

### 根因 A：客户端从不 include `sv_import.lua`

`lua/ulx/xgui/server/sv_import.lua` 第 7 行是 `if CLIENT then` —— 它是**客户端文件**。
服务端也确实做了 `AddCSLuaFile`：

```lua
-- modules/sv/xgui_server.lua:49-56
local xgui_server = { ..., "sv_import.lua", ... }
for _, file in ipairs( xgui_server ) do
    if file == "sv_import.lua" then
        AddCSLuaFile( "ulx/xgui/server/" .. file )   -- 只有它被发给客户端
    end
    include( "ulx/xgui/server/" .. file )
end
```

但客户端的加载清单 `framework/init.lua:72-99 (loadAllModules)` 是
`xgui_core.lua` + 6 个主模块 + `settings/{client,server}.lua` + gamemodes
—— **`xgui/server/` 下一个都没包含**。

于是客户端的这三个注册全部没发生：

```lua
xgui.prepareDataType("importstatus")                 -- :10  → hook 表没建
xgui.addSubModule("import", BuildImportPanel, ...)   -- :138 → 子模块没注册
xgui.hookEvent("importstatus", "process", ...)       -- :139 → 处理函数没注册
```

服务端照常推送（`sv_import.lua:228 xgui.addDataType("importstatus", ...)`），
客户端 `xgui.callUpdate("importstatus", ...)` 找不到 hook 表 → 走 `xgui_client.lua:280` 的报错分支。

### 根因 B：`registerModule` 对函数型 panel 调 `:Remove()`

```lua
-- modules/cl/xgui_client.lua:28-41
local function registerModule( moduleList, name, panel, icon, access, tooltip, extra )
	extra = extra or {}
	for i = #moduleList, 1, -1 do
		if moduleList[i].name == name then
			if moduleList[i].panel then moduleList[i].panel:Remove() end   -- ← 第 32 行
			if moduleList[i].tabpanel then moduleList[i].tabpanel:Remove() end
			if moduleList[i].xbutton then moduleList[i].xbutton:Remove() end
			table.remove(moduleList, i)
		end
	end
	...
```

`import` 子模块的 `panel` 存的是**构造函数**而不是 VGUI 面板
（实测 16 个子模块里，只有它的 `type(panel)` 是 `function`，其余 15 个都是 `Panel`）：

```lua
xgui.addSubModule("import", BuildImportPanel, "xgui_importolddata", "settings")
--                          ^^^^^^^^^^^^^^^^ 函数
```

所以**第二次注册同名子模块时必然抛错**：

```
attempt to index field 'panel' (a function value)   @ xgui_client.lua:32
  3. unknown - .../ulx/xgui/server/sv_import.lua:138
```

而 `include` **是会重复执行的**（实测：`include("ulx/xgui/framework/init.lua")` 两次，
末尾的 `Msg` 标记计数 2 → 3 → 4），每次换图 `LocalPlayerReady` 重新触发 `xgui.init()`
→ `loadAllModules()` → 重复注册。**所以一旦补上根因 A 的 include，换图必崩。**

### 实测复现（真实场景）

| 步骤 | 结果 |
|---|---|
| 地图切换前 | 子模块 16 个（含 `import`，来自我手动 include） |
| `changelevel gm_construct` 之后 | 子模块 **15 个**，`import` 消失 |
| 日志 | `attempt to index field 'panel' (a function value)` @ `sv_import.lua:138`，随后 `importstatus, clear/process/done` 三条报错重现 |

### 修复（两步都要，已实测验证）

**第 1 步**，`xgui_client.lua:28-41`，把 `:Remove()` 换成类型安全调用：

```lua
local function safeRemove( v )
	if ispanel( v ) then v:Remove() end
end
-- 循环体内改为
safeRemove( moduleList[i].panel )
safeRemove( moduleList[i].tabpanel )
safeRemove( moduleList[i].xbutton )
```

> **两个坑**（都实测过）：
> - 不能用 `IsValid(v)` 做守卫 —— **`IsValid()` 对函数会抛错**
>   （`lua/includes/util.lua:318: attempt to index local 'object' (a function value)`）
> - 不能用 `type(v) == "userdata"` —— **GMod 里 `type(panel)` 返回的是 `"Panel"`**，会导致真面板被跳过
> - 正确的是 `ispanel(v)`：实测 `ispanel(panel)=true`、`ispanel(function()end)=false`

**第 2 步**，`framework/init.lua` 的 `loadAllModules()` 里补一行：

```lua
include( "ulx/xgui/server/sv_import.lua" )
```

**验证结果**（内存打补丁跑完整文件，未改磁盘）：

```
runOk            = true
processHandlers  = 1      ← hookEvent("importstatus","process",...) 注册成功
importRegistered = true   ← 子模块注册成功
```

---

## BUG-3（低）`sv_items.lua` 的客户端 net.Receive 是死代码

`lua/ulx/xgui/server/sv_items.lua`（761 行）第 `694-710` 行：

```lua
if CLIENT then
	net.Receive( "ulx_items_inventory", function()
		...
		hook.Run( "ULXItemsInventoryReceived", sid64, nick, weapons )
	end )
end
```

该文件不在 `AddCSLuaFile` 名单里（`xgui_server.lua:51` 只给 `sv_import.lua` 开了口子），
客户端拿不到，这段永不执行。

**实际影响很小**：全库检索 `ULXItemsInventoryReceived` 只有这 1 处（就是发出方），
游戏内实测监听者 **0 个**。服务端 `net.Start("ulx_items_inventory")` 发出去无人接收，
属静默丢弃。

**修复**：删掉这 17 行即可（没人监听那个 hook，加 AddCSLuaFile 反而多传一个 761 行文件）。

---

## BUG-4（低）版本号回退值是过期的

`ulx.VERSION` 是 `2.98.52`，两处硬编码回退仍是 51：

| 位置 | 代码 |
|---|---|
| `lua/ulx/xgui/framework/init.lua:54` | `ulx.VERSION_STR or "v2.98.51"` |
| `lua/ulx/xgui/xgui_core.lua:71` | `ulx.VERSION_STR or "v2.98.51"` |

`ulx.VERSION_STR` 在 `shared/defines.lua:10` 定义为 `"v" .. ulx.VERSION`，正常路径非 nil，
只在异常时显示过期号。发版容易漏改，建议改成 `"v" .. (ulx.VERSION or "?")`。

---

## 潜伏风险（未复现，但值得加保护）

### RISK-1 `chat.lua:102` 的 gsub 没有 nil 保护

```lua
local message = string.gsub( info.message, "%%curmap%%", game.GetMap() )
```

8-17 日志出现过两次：

```
[ultra ulx] .../chat.lua:102: bad argument #3 to 'gsub' (string/function/table expected)
Timer Failed! [ULXAdvertnumber1][@.../chat.lua (line 134)]
Timer Failed! [ULXAdvertnumber2][@.../chat.lua (line 134)]
```

本轮**未复现**：正常地图下 `game.GetMap()` 是字符串；添加广告触发（rpt=2s）不报错；
`changelevel` 切图期间也不报错。但我用 `string.gsub(s, "%%curmap%%", nil)`
复现出了**完全相同**的错误文本，所以根因可确认就是 `game.GetMap()` 返回 nil。

**建议**（2 行）：
```lua
local message = string.gsub( info.message, "%%curmap%%", game.GetMap() or "" )
message = string.gsub( message, "%%host%%", GetConVarString( "hostname" ) or "" )
```
`Timer Failed` 意味着定时器**被销毁且不再重建** —— 一条广告出错之后整个轮播就停了，
属于「一旦命中就静默失效」。

### RISK-2 `settings/server.lua:980` 的 `plist.lblDescription`

历史日志：`.../xgui/settings/server.lua:980: attempt to index field 'lblDescription' (a nil value)`

该行**在当前开发代码里仍然是** `plist.lblDescription:SetText( "MOTD 使用下方基本模板自动生成。\n" )`。
`lblDescription` 在 `:597` 创建、`:598` 加进布局，`ConVarUpdated` 由
`hook.Add("ULibReplicatedCvarChanged", "XGUI_ulx_showMotd", ...)`（`:994`）触发，
且 `:996` 会立即手动调一次。

实测：打开 MOTD 子模块正常，连续改 `ulx_showMotd` 为 0/2/3/1 均**未报错**。

**建议**：给 `:974/:977/:980/:983/:989` 加 `if plist.lblDescription then` 守卫，
并在面板销毁时 `hook.Remove("ULibReplicatedCvarChanged", "XGUI_ulx_showMotd")`（现在没有清理）。

---

## 排查过、确认没问题的

| 检查项 | 结果 |
|---|---|
| `hook.Add` 同名冲突 | 无。唯一「重复」是 `ULibReplicatedCvarChanged :: "XLIB_"..cvar`（6 处），动态拼 cvar 名 |
| 同一 repconvar 被多控件绑定 | 无。42 个绑定，42 个互不相同 |
| `DCheckBoxLabel` 是否缺 `SetValue` | **不缺**。游戏内实测 `DCheckBoxLabel`/`DCheckBox` 都有 `SetValue`/`GetValue`/`SetChecked` |
| 15 个设置子模块逐个打开 | 全部无报错 |
| 6 个主标签逐个切换 | 全部无报错 |
| 模块加载失败 | 无 `[ULX] Module load failed` |
| `disabledModules` 禁用表 | 两处都是空表（bhop 已恢复），与注释一致 |

**重要**：8-17 日志里那批 `xlib.lua:42 / 316 / 511` 的 `SetValue` / `Choices` 报错，
**在当前开发版没有复现**，且代码对应行的内容已经不是报错时那句
（例如 `xlib.lua:511` 现在是 `if t.numOffset == nil then`，不是 `#pnl.Choices`）。
结合你的提交历史（`3a19e6e cleanup(xgui): 移除 4 个无发送端的死网络接收器`、
`c79fdb7 perf(xgui): 热路径局部缓存 + 修复废弃钩子`），那批应该已经修掉了。
**别把历史日志当当前 bug 清单用。**

---

## 修复优先级

| 序 | 项 | 改动量 | 收益 |
|---|---|---|---|
| 1 | BUG-2 两步修复 | 1 个辅助函数 + 1 行 include | 找回一个功能 + 消掉每次会话 33 行错误日志 |
| 2 | BUG-1 AI Bot | 3 行清单 | 找回 284 行代码 + 4 语言翻译对应的功能 |
| 3 | BUG-4 版本回退值 | 2 处小改 | 发版卫生 |
| 4 | RISK-1 广告 nil 保护 | 2 行 | 防广告轮播静默停摆 |
| 5 | BUG-3 死代码 | 删 17 行 | 清洁 |
| 6 | RISK-2 lblDescription | 5 处守卫 + hook 清理 | 防御性 |

前两项都是「往清单里加一行」的量级，但影响是从**功能不存在**变成**功能可用**。

**注意顺序**：BUG-2 的两步必须一起做。只加 include 会让换图必崩（根因 B）。

---

## 附录：复现方式

```bash
# 桥状态
node ultra-ulx-4x-体检/bridge/dsh.mjs status

# BUG-1：标签页只有 6 个
node ultra-ulx-4x-体检/bridge/dsh.mjs lua-client "local t={} for _,m in ipairs(xgui.modules.tab) do t[#t+1]=m.name end return t"

# BUG-2：子模块里没有 import
node ultra-ulx-4x-体检/bridge/dsh.mjs lua-client "local t={} for _,m in ipairs(xgui.modules.submodule) do t[#t+1]=m.name end return t"

# BUG-2 根因 B：import 的 panel 是函数
node ultra-ulx-4x-体检/bridge/dsh.mjs lua-client "for _,m in ipairs(xgui.modules.submodule) do if m.name=='import' then return type(m.panel) end end"
```

把开发目录装进游戏（你自己的脚本，只写 `addons/Ultra ULX`）：
```powershell
powershell -File "ultra ulx 开发调试目录/scripts/sync_to_addons.ps1"
```

---

# 修复记录（2026-10-01）

## BUG-1 按你的决定搁置

你说明这是主动搁置的规划（API 驱动的陪玩 bot + TTS + 底层脚本驱动），**本次未改动**。
留一条给将来：真要启用时是 **3 行清单** —— `framework/init.lua:76`、
`xgui_server.lua:31`（AddCSLuaFile）、`xgui_server.lua:49`。

## BUG-2 实际是 4 个缺陷叠加，已全部修复并验证

原判「两个缺陷」低估了。完整根因链：

| 编号 | 缺陷 | 后果 |
|---|---|---|
| **2A** | 客户端从不 `include` `sv_import.lua` | 三个注册全不发生 |
| **2B** | `registerModule` 对函数型 `panel` 调 `:Remove()` | 重复注册必崩（换图触发） |
| **2C** | 状态标记用了 GMod **写不进去**的文件名 | 导入状态永远记不住 |
| **2D** | 客户端可选清单比服务端少 2 项 | `downloads.txt`/`gimps.txt` 勾不到 |

### 2C 是新发现，也是最隐蔽的一个

迁移功能用 `.import_pending` / `.import_complete` 记录状态。实测 GMod 的文件系统：

| 文件名 | `file.Write` |
|---|---|
| `zz_noext.txt` / `zz_noext.json` / `zz_noext.dat` | ✅ true |
| `.zzdot.txt` / `_zzunder.txt` / `zz_.a.txt` / `zz_-a.txt` | ✅ true |
| `zz_noext`（无扩展名） | ❌ false |
| `zz.tar.gz`（两个点） | ❌ false |
| `.import_pending`（点在开头 → 名字为空） | ❌ false |
| `_import_pending` | ❌ false |

**规则：文件名必须是「名称.单扩展名」——恰好一个 `.`，且两侧非空。**
所以 `.import_pending` 永远写不进去，`complete` 恒为 `false`，
导入完成后状态无法记住，「跳过」也不会生效，每次进游戏都会重新提示。

顺带：**`file.Write` 不会自动建目录**，目标目录必须先 `file.CreateDir`。

### 改动清单（3 个文件，+30 −15）

```
lua/ulx/modules/cl/xgui_client.lua | 15 ++++++++++++---
lua/ulx/xgui/framework/init.lua    |  4 ++++
lua/ulx/xgui/server/sv_import.lua  | 26 ++++++++++++++------------
```

1. **`xgui_client.lua`** — 新增 `safeRemove( v )`，用 `ispanel( v )` 判定后替换三处 `:Remove()`
2. **`framework/init.lua`** — `loadAllModules()` 里补 `include( "ulx/xgui/server/sv_import.lua" )`
3. **`sv_import.lua`** — 状态标记改名 `.import_pending` → `import_pending.txt`、
   `.import_complete` → `import_complete.txt`（12 处）；客户端清单补 `downloads.txt`/`gimps.txt`

## 游戏内验证结果

用 `data/ulx/` 造了 3 个带标记的测试文件（**测试前已完整备份 `data/ultra_ulx/`，测完已还原**）：

| 步骤 | 结果 |
|---|---|
| 服务端检测 | 日志 `[Ultra ULX] 检测到原版 ULX 数据 (data/ulx/)`；`import_pending.txt` 落盘 |
| 子模块注册 | `xgui.modules.submodule` 16 项，含 `import` ✅ |
| hook 注册 | `hook.importstatus.process` 处理函数数 = **1** ✅ |
| 启动错误 | 原本每次会话 33 行 `(importstatus, ...)` 报错 → **0** ✅ |
| 真实路径导入 | 客户端发 `_xgui importOldData adverts.txt,motd.txt,banreasons.txt` → 文件内容确实变成测试数据 ✅ |
| 状态翻转 | `import_complete.txt` = `"adverts.txt\nmotd.txt\nbanreasons.txt"`，`import_pending.txt` 已删，`complete:true / pending:false` ✅ |
| **换图回归** | 换图后 16 项、`import` 仍在、`processHandlers` 仍为 1、**0 错误** ✅（修复前这里必崩） |

**你的真实数据已完整还原**：`adverts.txt` 1133B、`motd.txt` 2185B、`banreasons.txt` 219B，
首行与原始内容一致；测试用的 `data/ulx/` 与状态标记已删除，回到测试前状态。

## 仍未处理的

| 项 | 状态 |
|---|---|
| BUG-1 AI Bot | 按你的决定搁置 |
| BUG-3 `sv_items.lua` 死代码 | 未动（无可见后果） |
| BUG-4 版本回退值 v2.98.51 | 未动（2 处小改） |
| RISK-1 广告 `game.GetMap()` nil 保护 | 未动（2 行） |
| RISK-2 `lblDescription` 守卫 | 未动（未复现） |

改动只在开发目录，尚未 commit。`git status` 现在是 3 个 M。
