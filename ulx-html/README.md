# Ultra ULX — GMod HTML 管理面板

Garry's Mod (GMod) 的 Ultra ULX 管理界面 HTML 布局设计草案。基于 **960×540** 像素的 CEF (Chromium ≤85) 渲染环境，使用 drawio SVG 设计稿驱动的像素级精确布局与两阶段线性开机动画。

## ✨ 特性

- **像素级精确布局** — 40+ 元素坐标与 drawio 设计稿偏差 ≤1.1px
- **两阶段线性开机动画** — Phase 1 (0–0.5s) 四面板同时向心滑入；Phase 2 (0.5–1s) 内部元素归队，全程线性无缓动
- **配置驱动架构** — 所有坐标/颜色/字体/动画参数集中在 `config.js`，`inject.js` 自动注入 CSS 变量与 DOM 定位
- **口袋/钱包式遮挡方案** — 解决 CEF `overflow:hidden` 无法裁剪绝对定位子元素的兼容问题

## 📁 目录结构

```
├── src/
│   ├── index.html       # 主页面（含桥接契约注释）
│   ├── css/vars.css     # 结构性样式（全部走 CSS 变量）
│   └── js/
│       ├── config.js    # 全局配置（坐标/颜色/字体/动画）
│       ├── inject.js    # 配置 → CSS变量 + DOM 坐标注入
│       ├── anim.js      # 两阶段线性动画引擎
│       └── main.js      # 启动控制器
├── htmd界面草图设计/    # drawio SVG 设计稿（Day 1-9 动画关键帧）
├── docs/                # 设计文档
├── animation.png        # 120fps 动画参考（APNG 无损）
├── make_anim.py         # 帧 → APNG/GIF 合成脚本
├── AGENTS.md            # AI 助手协作指南
├── DESIGN.md            # 设计系统 token 文档
└── PLAN.md              # 开发计划
```

## 🚀 运行

直接用浏览器打开 `src/index.html` 即可预览（`file://` 协议）。

在 GMod 中通过 `DHTML` 面板加载：

```lua
local panel = vgui.Create("DHTML")
panel:SetSize(960, 540)
panel:OpenURL("file:///garrysmod/html/index.html")

-- 与 Lua 通信
panel:QueueJavascript("gmod.Receive('EventName', " .. util.TableToJSON(data) .. ")")
```

## 🎬 动画时间线

| 阶段 | 时间 | 内容 |
|------|------|------|
| Phase 1 | 0–0.5s | 顶栏↓ / 底栏↑ / 侧栏→ / 主面板← 四面板同时 |
| Phase 2 | 0.5–1s | 搜索↓ / 按钮列队→ / 信息栏↓ / 用户栏↑ / 面板压缩 |
| 收尾 | 1–1.4s | 主面板文字淡入 |

## 🛠 开发

修改任何参数只需编辑 `src/js/config.js`，然后调用 `ULX_INJECT.inject()` 刷新全页面。

```bash
# 重新生成动画参考图（需先录制帧到 frames/）
python make_anim.py apng    # APNG 无损
python make_anim.py gif     # GIF
```

## ⚠️ GMod CEF 兼容性说明

- 目标 **Chromium ≤ 85**：禁用 ES modules、`fetch()` 等新特性
- `overflow:hidden` **不裁剪** `position:absolute` 子元素 → 用遮挡层（口袋底板、顶栏 z-index）方案处理
- 全部资源本地化，无 CDN 依赖

## 📜 许可

本项目为设计草案，仅供学习参考。
