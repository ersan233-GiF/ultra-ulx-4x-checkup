# Ultra ULX 体检项目

这个目录放的是对 Ultra ULX 插件的审计产物：清单、对照、记录、工具。
**不移动任何文件** —— 文档按时间分三期，索引在这里，各自的状态也标在这里。

---

## 当前数字（每次核验时重取，不抄旧快照）

| 项 | 值 |
|---|---|
| 开发仓库 | `garrysmod\ultra ulx 开发调试目录`，git `main` |
| 同步目标 | `addons\ultra ulx` 与 `addons\Ultra ULX`，由 `tools/sync-addon.mjs` 推送 |
| Lua 文件 | 129 个，31907 行 |
| 版本 | 2.98.52（基线 ULX 3.81 + ULib 2.72） |
| 词典 | zh-cn / en / ru / lzh 各 1564 条，键集一致 |
| 门禁 | 35 项，通过 34（唯一红项是已知的键碰撞计数，数据性质） |
| 未推送 | 65 个提交 |

体量分布：

```
ulx/modules    29 文件   9481 行   功能
ulx/xgui       23 文件   6386 行   界面
ulx/language    5 文件   6360 行   词典
ulx/shared     16 文件   5147 行   核心
ulx/server     13 文件   3673 行   核心
ulx/items       9 文件    353 行   道具注册表
ulx/client      3 文件    287 行
ulib/shared    12 文件     48 行   转发壳
```

---

## 文档索引

### 规则

| 文件 | 作用 |
|---|---|
| `AGENTS.md` | 前端改动流程、移动钩子按 realm 成对、同步先于测试 |

### 当前有效（2026-10-17 审计期）

| 文件 | 行数 | 作用 |
|---|---:|---|
| `代码说明书.md` | 388 | 每个模块做什么，怎么被加载 |
| `触发树.md` | 470 | 196 个 hook、78 个事件、175 个命令、41 个通道的因果图 |
| `功能缺失对照.md` | 585 | 与原作的逐项对照，含**为何不补**的理由 |
| `评审记录.md` | 479 | 逐轮的评审与事故记录，含我自己犯的错 |
| `数值审计.md` | 1034 | 数值的判定与依据，含三条没改的理由 |
| `数值清单.md` | 284 | **生成物**，8 段 234 个数值 |
| `来源对照表.md` | 220 | **生成物**，129 个文件哪些是发布版有的、哪些是本分支加的 |
| `工具与参照.md` | 73 | 装了哪些外部工具、从哪来、怎么用 |
| `与发布版的差异.md` | 158 | 相对 GitHub 发布版的差异 |
| `本地环境修复记录.md` | 106 | 本机游戏环境上做过的改动与备份位置 |

### 早期方案（2026-10-01 ~ 10-14，是决策记录，不是现状）

这几份写于动工之前，里面的**数字都过时了**，但**当时的取舍理由仍然有效**。

| 文件 | 性质 |
|---|---|
| `GMod开发与前端现代化方案.md` | 总方案 |
| `Ultra-ULX-换前端成本评估.md` | 换前端的成本，含否决理由 |
| `Ultra-ULX-4x-界面体检报告.md` | 第一版界面体检 |
| `Ultra-ULX-开发版-Bug清单.md` | 第一版缺陷清单 |
| `草图设计规格.md` | 从 drawio 提取的设计规格 |
| `设计黑名单.md` | 明确不做的设计 |
| `跨服共享与备份方案.md` | 跨服方案研究 |
| `分辨率档位适配方案.md` | 分辨率适配 |
| `前端设计审计.md` | 前端审计 |

### 已被取代

| 文件 | 为什么 |
|---|---|
| `开发进度.md` | 2026-10-14 的快照，写「127 文件 / 31347 行」而现在是 129 / 31907；按轮次记的部分已由 `评审记录.md` 覆盖 |
| `BACKUP-NOTE.md` | 11 行的备份说明，已并入本文档的记录 |
| `GMOD开发资料.md` | 资料汇编，与 `工具与参照.md` 重叠 |

**没有删这三份** —— 它们是记录，标明状态就够了。

---

## 工具

| 路径 | 作用 |
|---|---|
| `design/audit-all.mjs` | **门禁 35 项**，唯一的机械判据来源 |
| `design/gen-numeric-inventory.mjs` | 生成 `数值清单.md` |
| `design/gmod-api-surface.json` | 官方 API 面：4623 方法 + 2796 枚举 + 引擎 cvar 默认值 |
| `design/check-*.mjs` | 六个专项 spec，共 93 条断言 |
| `design/lua-check.mjs` | Lua 配平 |
| `design/backup.mjs` | 改动前备份到 `design/.backup/<时间戳>/` |
| `reference/tools/` | 官方 API 定义 12MB + 生成器 2MB |
| `reference/sdk/movevars_shared.cpp` | **Valve SDK 一手源码**，引擎 cvar 默认值 |
| `reference/ulx-v3.81/`、`reference/ulib-master/` | 原作全量 Lua |

检查工具的命令：

```sh
node design/audit-all.mjs "<addon lua 目录>"
node design/gen-numeric-inventory.mjs "<addon lua 目录>" "reference/ulx-v3.81/lua"
node design/check-timeunit.mjs
```

---

## 图片资产（约 69MB，保留不删）

它们是前端阶段的自测截图。**那套前端后来被否决了**（机主裁定「先依旧使用原来的前端」），
所以多数图拍的是一个没有采用的界面。

| 路径 | 体量 | 最新 | 是什么 |
|---|---:|---|---|
| `ingame/` | 34.9MB | 2026-10-01 | 最早的游戏内测试，9 张 PNG + 38 个日志 + 4 个 PowerShell 脚本 |
| `design/shots/` | 19.8MB | 2026-10-12 | 283 张，前端迭代过程 |
| `shots/` | 7.4MB | 2026-10-01 | 6 张，最初的效果对照 |
| `design/snapshots/` | 7.1MB | 2026-10-14 | 103 张，逐项验收 |

**没有删。** 它们是那个阶段的记录，而且有几张（如 `ingame/console.log.bak`）是当时的原始日志。

---

## 不在版本控制下

这个项目不是 git 仓库，所以没有历史。用 `清单.txt` 代替：

```sh
node design/gen-manifest.mjs    # 271 个文件的 sha256 前 12 位
```

把它和 `清单.txt` 里的块对比，就知道哪些文件变过。

---

## 仓库里的 scripts/ 被有意排除

`.gitignore` 第 49 行是 `scripts/*`，只放行三个文件：

```
!scripts/check_langs.js
!scripts/strip_comments.py
!scripts/validate.sh
```

**29 个脚本里 26 个不入库**，包括 `query_bhop_server.py` —— 而它正是产出参考服实测值的那个
（A2S 查询，服务器地址写在文件第 9-10 行）。

**这个排除是既有决定，本轮没有改。** 但值得你重新考虑：测量工具不入库，
下次就没人能复现那份实测。

---

## 已撤回：我加的两个面板（2026-10-17）

机主的规矩是前端不许我自己设计。我在「接线」任务里加了两个面板，机主指出来后**全部撤回**：

| 撤回的东西 | 位置 |
|---|---|
| `xgui/bhop.lua` | 删除，96 行 |
| `xgui/coord.lua` | 删除，115 行 |
| 两份加载清单里的两个条目 | 客户端与各一份 |
| 服务端模块里的两条网络中继 | `ulx_bhop_xgui` 与 `ulx_coord_xgui` |

**仓库与 addon 两边都删了**，现在是 127 个 Lua 文件对 127 个。

### 顺带发现的工具坑

`tools/sync-addon.mjs` **只复制、不删除**。仓库里删掉的文件会留在 addon 里，
而脚本只会打印 `[extra] in the addon only: 2` 然后继续说两者一致。
**从仓库删文件之后必须手动删 addon 里的那一份**，否则游戏照常加载它。

---

## 挂载检测那次修正（本轮真正的修复）

`ulx/items/init.lua` 的 `isGameMounted` 用 `engine.GetGames()` 当第一判据，
而官方 API 原文是：

> Returns an array of tables corresponding to **all games from which Garry's Mod supports
> mounting content**.

**那是一张编译进引擎的能力表，与这台服务器装了什么无关。** 于是没装 CS:S 的机器报出
`已挂载: cstrike, dod, portal`，26 件 CS:S 武器全部注册。

改成探针文件判定：`file.Exists(<该游戏独有的贴图>, "GAME")`，
它遍历所有挂载路径（含 VPK）—— **这才是发布版能用的判据**：
有内容的服出现该分类，没内容的服不出现。探针表仍是原来那 10 个游戏，一个没加。

---

## 未决事项

| 事项 | 状态 |
|---|---|
| `sv_gravity` 用 800 而参考服与 Valve SDK 都是 600 | **待机主裁定**，证据在 `数值审计.md` 第二十六节 |
| `autoexec.cfg` 里 9 个 `mat_*` / `r_*` 值的引擎默认值 | **本机无依据**，需要游戏里跑一次 `cvarlist` 再 `condump` |
| 我放进游戏目录的七个 autostrafe 脚本与 `addons_dev/` | **待机主决定去留**，清单在 `来源对照表.md` |
| 更新检查指向原作 | **已更正**：本地 build 文件存在且比上游旧，网络一通就会报有更新。见 `数值审计.md` 第二十八节 |
| `design/.cdp-profile` 455MB | 被 Edge 进程占用，**关掉 Edge 后可删** |
| `ulx/xgui/server/sv_import.lua` 的导入面板 | 三个缺陷叠加，**修它等于设计界面**，已记档 |

