# 前端设计库

给 Ultra ULX 前端用的本地参考资料。全部离线，无 CDN 依赖。

建立于 2026-10-14。

---

## 目录

```
design-skills/
├── INDEX.md                      本文件
├── techniques/                   技法配方（按实测的 CEF 86 能力写）
│   ├── gmod-cef-capabilities.md  ★ 先读这份
│   ├── 01-glassmorphism.md       毛玻璃
│   ├── 02-animated-backgrounds.md 动态背景
│   ├── 03-motion-buttons.md      动效按钮
│   └── 04-toggles-and-switches.md 开关与控件
├── design-md/                    品牌设计系统（Google Stitch 格式）
└── web-animation-skills/         动画技能集（glassmorphism / micro-interaction / 60fps…）
```

---

## 先读哪一份

| 你要做什么 | 读这份 |
|---|---|
| 不确定某个 CSS 特性能不能用 | `techniques/gmod-cef-capabilities.md` |
| 想做毛玻璃 | `techniques/01-glassmorphism.md` |
| 想做动态背景 | `techniques/02-animated-backgrounds.md` |
| 想做按钮动效 | `techniques/03-motion-buttons.md` |
| 想做开关/复选/分段控件 | `techniques/04-toggles-and-switches.md` |
| 想要某个品牌的视觉语言 | `design-md/<品牌>/DESIGN.md` |
| 想要动画方法论 | `web-animation-skills/<技能>/SKILL.md` |

---

## 最重要的一条

**这个引擎是 Chromium 86，而且它的特性支持和网上教程不一样。**

实测出来的两条反直觉结论：

```
backdrop-filter            OK    <- 不加前缀才行
-webkit-backdrop-filter    NO    <- 加了反而失效

mask-image                 NO
-webkit-mask-image         OK    <- 这里又必须加前缀
```

还有一整批**静默失效**的：`color-mix()`、`:is()`、`:where()`、`:has()`、CSS 嵌套、
`@container`、`aspect-ratio`、裸 `inset`。

**静默失效 = 不报错、样式就是不生效。** 所以必须查表，不能凭记忆。

---

## 你点名的四类，结论

| | 能不能做 | 靠什么 |
|---|---|---|
| 毛玻璃 | **能** | `backdrop-filter: blur()`，不加前缀 |
| 动态背景 | **能** | `conic-gradient` + `@property` + `filter: blur` + `mix-blend-mode` |
| 动效按钮 | **能** | `transform`/`opacity` + Web Animations + `@property` 让自定义属性可过渡 |
| 高设计开关 | **能** | 纯 CSS，无特殊依赖 |

**唯一的限制不是引擎，是 GMod 本身**：CEF 面板底下是游戏画面，
`backdrop-filter` **糊不到游戏**，只糊面板自己的背景。
想要"毛玻璃浮在游戏上"必须先截图当背景。

---

## design-md：品牌设计系统

已下载 **84** 份，完整无缺。每份是一个 YAML 前页 + Markdown 叙事，
定义该品牌的颜色 token、排版层级、圆角、间距和组件。

这个格式来自 Google Stitch：把一份丢进项目根目录，agent 读它就能生成风格一致的界面。

### 已下到的品牌

```
  1win           airbnb         airtable       aljazeera      apple          binance        
  bmw            bmw-m          bugatti        cal            claude         clay           
  clickhouse     cohere         coinbase       composio       cursor         dell-1996      
  dji            elevenlabs     expo           ferrari        figma          framer         
  hashicorp      hp             ibm            intercom       jobright       kraken         
  lamborghini    linear.app     lovable        mastercard     mercury        meta           
  minimax        mintlify       miro           mistral.ai     mongodb        mydealz        
  nerdwallet     nike           nintendo-2001  notion         nvidia         ollama         
  opencode.ai    oracle         oura           pinterest      playstation    posthog        
  raycast        renault        replicate      resend         revolut        runwayml       
  sanity         sap            sentry         shopify        slack          spacex         
  spotify        starbucks      stripe         supabase       superhuman     tesla          
  theverge       together.ai    uber           vercel         vodafone       voltagent      
  warp           webflow        wired          wise           x.ai           zapier         
```

### 怎么用

1. 挑一份，例如 `design-md/linear.app/DESIGN.md`
2. 读它的 YAML 前页，拿到 `colors` / `typography` / `rounded` / `spacing` / `components`
3. **解析所有 `{colors.primary}` 这类引用**，换成实际值
4. 用 `techniques/gmod-cef-capabilities.md` 过滤掉这个引擎不支持的写法

**第 4 步不能省** —— 品牌系统是按现代浏览器写的，里面有 `color-mix()`、`:is()` 之类。

---

## web-animation-skills：动画技能集

来自 `iart-ai/web-animation-skills`，每个技能一份 `SKILL.md` 加可选参考文件。

| 技能 | 文件 | 覆盖 |
|---|---|---|
| `60fps-animation` | 2 | 性能与剖析 |
| `accessible-animation` | 2 | prefers-reduced-motion 等无障碍 |
| `ascii-animation` | 1 | 字符动画 |
| `glassmorphism` | 3 | 毛玻璃配方 |
| `gsap-web` | 1 | GSAP，CEF 里要自带库文件 |
| `lottie-animation` | 0 | Lottie，体积大 |
| `micro-interaction` | 0 | 微交互，纯 CSS 与 Framer Motion 两套 |

---

## 复现能力测试

`techniques/gmod-cef-capabilities.md` 的数据来自一个真机探针。
想重测时，做法是：在 addon 里放一个 `html/<名>/index.html`，
用 `CSS.supports` 和能力检测逐项测，通过 `DHTML:AddFunction` 把结果写回 `data/`。

**一个必须避开的坑**：页面内联脚本在解析时执行，而 `AddFunction` 要等 `OnDocumentReady`。
**直接调桥会拿到 nil。** 必须轮询等待，代码见那份文件。

探针的原始结果留在 `garrysmod/data/cef_caps.json`。

