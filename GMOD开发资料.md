# Garry's Mod 开发资料全集

为 Ultra ULX 下一代架构准备。每一条都取自实际读到的页面或本机实测，没核实的标"未确认"。

---

## 一、官方文档入口

| 用途 | 地址 |
|---|---|
| 文档总入口 | https://wiki.facepunch.com/gmod/ |
| **钩子总表（260 个 GM 钩子）** | https://wiki.facepunch.com/gmod/GM_Hooks |
| 钩子行为与用法 | https://wiki.facepunch.com/gmod/Hook_Library_Usage |
| **引擎限制（唯一权威页）** | https://wiki.facepunch.com/gmod/Networking_Usage |
| 本地化机制 | https://wiki.facepunch.com/gmod/Addon_Localization |
| 自动刷新 | https://wiki.facepunch.com/gmod/Auto_Refresh |
| 创意工坊创建 | https://wiki.facepunch.com/gmod/Workshop_Addon_Creation |
| 创意工坊更新 | https://wiki.facepunch.com/gmod/Workshop_Addon_Updating |
| **服务端不能强推的 convar** | https://wiki.facepunch.com/gmod/Blocked_ConCommands |
| Lua 编辑器指引 | https://wiki.facepunch.com/gmod/Lua_Editors |

按表的钩子索引（同一 wiki）：`ENTITY_Hooks` `WEAPON_Hooks` `PANEL_Hooks` `PLAYER_Hooks` `EFFECT_Hooks`
`NEXTBOT_Hooks` `DRIVE_Hooks` `SANDBOX_Hooks` `TOOL_Hooks` `2D_Rendering_Hooks` `3D_Rendering_Hooks`

**已 404 的旧入口**：`/gmod/Documented_Hooks` `/gmod/Hooks` `/gmod/Global` `/gmod/Libraries`

---

## 二、开发工具

### 已装好并验证

| 工具 | 版本 | 作用 |
|---|---|---|
| **Pollux.gmod-glua-ls** | 1.2.1 | GMod 语言服务器。补全/跳转/诊断，以及别家没有的：**realm 感知**（直接报"服务端调了客户端函数"）、ENT/SWEP/TOOL 解析、**`net.Start`/`net.Receive` 载荷与读写顺序校验**、hook 签名补全、VGUI 层级 |
| **goz3rr.vscode-glualint** | 0.11.2 | 保存即跑 glualint |
| **glualint.exe** | 1.30.0 | 唯一真正懂 GMod 的独立 linter，在 `D:\程序\harness远程\tools` |

**关键约束**：工作区根必须**直接是 addon 或 gamemode 目录**，不能是整个 `garrysmod/`。

**升级的坑**：`--force` 在已装旧版时报 "already installed" 并退出 0，**必须写版本号**：

```
code --install-extension Pollux.gmod-glua-ls@1.2.1
```

### 已卸掉

`venner.vscode-glua-enhanced`（**官方文档点名会阻止语言服务器启动**）、`acidic9.glua`（冗余）、`lixquid.gmod-luadev`（2016 停更）。

### 还想要

| 工具 | 状态 |
|---|---|
| `glua_check` | 需 Rust。与编辑器同源诊断，支持 SARIF，可当 CI 门禁。**有无 Windows 预编译未确认** |
| `selene` | 快，但**没有 GMod 标准库**，须自写 `gmod.yml`（`base: lua51`、`lua_versions: [luajit]`、`globals`） |
| `luacheck` | 已停更，只能手写 `.luacheckrc` globals |

**重要更正**：`glualint` **没有 globals 白名单选项**，配置是一组扁平 `lint_` 键；而且它**不检查未定义全局**，GMod 全局名不会误报。需要白名单的是 selene / luacheck。

### 调试

`gm_rdb` 随语言服务器分发，**rdb DLL 与 `launch.json` 已就位**，但**只支持 SRCDS 独立服务器** —— `+map` 起的监听服务器断点无效。

### 打包发布

```
gmad.exe create -folder "<addon 目录>" -out "<输出.gma>"
gmpublish.exe create -addon "x.gma" -icon "x.jpg"
gmpublish.exe update -addon "x.gma" -id <id> -changes "说明"
```

图标必须 **512x512 baseline JPEG**。两个 exe 都在游戏 `bin/` 下，**没有任何官方弃用公告**。

---

## 三、引擎硬限制

### 网络

| 项 | 值 |
|---|---|
| 单条消息上限 | **65,533 字节**（引擎另加 3 字节） |
| 单条 `net.WriteString` | 65,532 字符，**遇 NUL 截断**（二进制用 `WriteData`） |
| 内部发送缓冲 | ~256 kb，**溢出踢客户端** |
| 可靠通道 | ~120 kb/s per client |
| 不可靠通道 | ~12 kb/s 时**客户端冻结**（wiki 记录的 bug） |
| **`net.WriteTable`** | **溢出静默不报错**，每键值对加 16 bit，键序可能变 |
| 名字表 | `util.AddNetworkString` 与 `SetNW*` **共用 4095 槽位** |
| 时序 | 客户端 `GM:InitPostEntity` 跑完前消息不保证送达 |

**每个消息名只能有一个 `net.Receive`**；查找时名字转小写。

### 其它

- `hook.Run` **最多返回 6 个值**
- `language.GetPhrase` 返回串**限 4000 字节**
- 服务端 `PrintMessage` / `ChatPrint` 走 umsg，**上限 ~250 字符**，更长的必须 net 发 + `chat.AddText`
- `Player:GetInfo` 返回串**截断到 259 字节**

---

## 四、2013 年后新增的钩子

| 钩子 | 版本标记 | 用途 |
|---|---|---|
| **`OnClientLuaError(error, ply, stack, name)`** | **2025.05.16** | 逐玩家捕获 Lua 错误 |
| `ClientSignOnStateChanged(userID, oldState, newState)` | 2021.03.31 | 进出服状态；**内部无有效 Player 对象** |
| `OnPlayerPhysicsPickup(ply, ent)` | 2021.01.27 | 记录拿取，不用轮询 |
| `OnScreenSizeChanged(oldW, oldH, newW, newH)` | 2020.04.29 | HUD/UI 重排 |
| `OnEntityWaterLevelChanged(ent, old, new)` | 2020.03.17 | 状态变化替代轮询 |
| **`OnPermissionsChanged()`** | 页面 2022 年建，无标记 | **权限授予/撤销时触发**，唯一原生权限变更信号，**可替代轮询 users.txt** |
| `OnReloaded` / `OnGamemodeLoaded` / `PostGamemodeLoaded` | 无 | 生命周期替代 timer |
| `NotifyShouldTransmit(ent, shouldtransmit)` | 无 | 替代 PVS 轮询 |
| `EntityNetworkedVarChanged(ent, name, old, new)` | 无 | 仅 NW2，**客户端值应用前**触发 |
| `OnEntityCreated` / `EntityRemoved` / `NetworkEntityCreated` | 无 | `OnEntityCreated` 文档明确说比 `ents.GetAll()` 循环更高效 |

**版本标记的陷阱**：wiki 只在近年新增上标版本，约 2019 年迁移时才有。**没有标记不等于老**。

### 认证

- `PlayerAuthed(ply, steamid, uniqueid)`
- **`NetworkIDValidated(name, steamID, ownerID)`** —— `ownerID` 是**许可证持有者**，可做**小号检测**。**单人和 `sv_lan 1` 多开时不触发**
- `Player:IsFullyAuthenticated()`

---

## 五、语言与本地化

**原生**：`language.Add(key, text)` 运行时单语言；多语言走 `resource/localization/<lang>/*.properties`，`en` 先加载作兜底，`#key` 在多数文本字段可用。

**官方明说 `language.Add` 不适合多语言插件** —— 所以自建词典是**必要的**，不是重复造轮子。

### 本机实测（wiki 上没有的）

**`gmod_language` 的 flags = 640 = `FCVAR_ARCHIVE(128) + FCVAR_USERINFO(512)`**

推论：

- **服务端能读每个玩家自己的语言**：`ply:GetInfo("gmod_language")`，实测返回 `"zh-CN"`
- **服务端不能强推客户端语言**（`gmod_language` 在 `Blocked_ConCommands` 上）
- 返回值大小写与目录不同（`zh-CN` vs `zh-cn`）→ **映射必须大小写无关**

### 变更通知：没有服务端钩子

`LanguageChanged(lang)` 是**客户端**全局回调。**服务端没有任何语言变更钩子**，所以轮询 `ply:GetInfo` 是唯一途径。

---

## 六、新架构可以删掉的自制实现

| 现有自制 | 原生替代 | 判断 |
|---|---|---|
| 自建命令解析器（`commands.lua` 1228 行） | `concommand.Add` 提供分词、引号、帮助、补全 | **不能全删** —— 原生**不做参数类型校验**，且客户端能跑服务端命令（官方警告"永远在回调里查权限"）。**类型层保留** |
| 权限分级 | `GetUserGroup` / `IsUserGroup` / `IsAdmin` / `IsSuperAdmin` + `OnPermissionsChanged` | **不能删** —— 原生只有扁平组，**无继承无免疫**。但**变更可用钩子替代轮询** |
| 自建网络层 | `net.*` | 已是 `net`，但要**按上面的硬限制重审** |
| 自建配置存储 | `FCVAR_ARCHIVE` | 简单值可替代，复杂结构仍需文件 |
| 自建聊天打印 | `chat.AddText` 客户端接受 Color/Player/string 变参，自带队色 | **可简化** |
| **替换全局 `hook` 表** | `hook.Add` / `hook.Remove` / `hook.Run` | **不该替换** —— 正是"一个钩子抛错掐死全部"的根源，**新架构应去掉这层** |

### UI 层

官方还有 **`menubar`**、**`spawnmenu`**、**`notification`**、**`markup`** —— GMod 自己的管理/生成菜单就是这些搭的。

`GM:PopulateMenuBar` 与 spawnmenu/contextmenu 钩子让插件**扩展原生菜单**而不是自画一套。

`Editable Entities`（`GM:CanEditVariable` / `GM:VariableEdited`）是原生逐实体变量编辑。

---

## 七、未确认项

| 项 | 状态 |
|---|---|
| GitHub 全站抓不到（非公网 IP），数据来自镜像与第三方 API | 已知 |
| `glua_check` 有无 Windows 预编译二进制 | 未确认 |
| `GM:OnPermissionsChanged` 是 sandbox 触发还是只有主菜单 | 未确认 |
| 客户端改语言后引擎是否重发 userinfo | 未确认 |
| `gmpublish` 是否有弃用计划 | 未找到公告 |

---

## 八、对下一代架构的直接结论

1. **不要替换全局 `hook` 表** —— 用原生 `hook.Add`，需要保护就自己包 pcall
2. **词典自建是对的**，`language.Add` 官方明说不适合多语言
3. **服务端只发 key + 参数，客户端渲染** —— 有原生证据支持（`GetInfo` 可读、无服务端语言钩子）
4. **权限变更改用 `OnPermissionsChanged`** 替掉轮询
5. **网络层按 65,533 字节 / 256 kb 缓冲 / `WriteTable` 静默溢出重新设计**
6. **UI 优先扩展原生菜单**（menubar / spawnmenu），功能不够再自建
7. **命令类型校验保留自建**，但可以拆成独立的小解析层
