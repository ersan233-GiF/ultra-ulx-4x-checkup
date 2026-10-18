# GMod CEF 能力实测表

不是查资料得来的，是在真机面板里跑出来的。探针页面逐项测 `CSS.supports` 与运行时 API，
结果经桥写回磁盘。

```
Chromium 86.0.4240.198
User-Agent: Mozilla/5.0 (Windows NT; Valve Source Client) AppleWebKit/537.36
            (KHTML, like Gecko) Chrome/86.0.4240.198 Safari/537.36 GMod/13
```

---

## 一、结论先行：你要的四类全都做得了

| 想要的效果 | 能不能做 | 靠什么
|---|---|---|
| **毛玻璃** | **能** | `backdrop-filter: blur()` ✓ 无前缀 |
| **动态背景** | **能** | `conic-gradient` ✓ + `@property` ✓ + `filter: blur` ✓ + `mix-blend-mode` ✓ |
| **动效按钮** | **能** | `transform` / `opacity` ✓ + Web Animations ✓ + `@property` 让自定义属性可过渡 ✓ |
| **高设计开关** | **能** | 纯 CSS 即可，无特殊依赖 |

---

## 二、反直觉的两条（最容易踩）

```
backdrop-filter            OK    <- 不加前缀才行
-webkit-backdrop-filter    NO    <- 加了前缀【反而失效】

mask-image                 NO
-webkit-mask-image         OK    <- 这里又必须加前缀
```

同一个引擎里两条相反的规则。**照抄网上教程的写法，两处都会错。**

---

## 三、逐项实测

### 能用

```
backdrop-filter             毛玻璃
clamp()                     流体字号
gap (flexbox)               flex 间距
conic-gradient              锥形渐变，动态背景的底子
@property                   自定义属性注册
transition custom prop      依赖 @property，主题渐变色的关键
-webkit-mask-image          遮罩，必须带前缀
mix-blend-mode              混合模式
filter: blur                模糊
scroll-behavior: smooth     平滑滚动
overscroll-behavior         滚动链控制
position: sticky            吸顶
transform 3d / will-change  合成层
Web Animations API          element.animate()
requestAnimationFrame
prefers-reduced-motion
IntersectionObserver / ResizeObserver
```

### 不能用

```
color-mix()                 【多个现有文件正在用它，会渲染异常】
:is()  :where()  :has()     选择器全系不可用
CSS nesting                 不可用
@container                  容器查询不可用
aspect-ratio                不可用
inset                       【裸写不可用，写 top/right/bottom/left】
mask-image                  【裸写不可用，写 -webkit-mask-image】
-webkit-backdrop-filter     【见上，反的】
```

---

## 四、JavaScript 侧全绿

```
optional chaining ?.    nullish ??      Array.flat
Object.fromEntries      String.replaceAll  Promise.allSettled
globalThis              BigInt
localStorage            sessionStorage    两个都可用
SVG inline              canvas 2d         FontFace (woff2)
IntersectionObserver    ResizeObserver
```

### 一个重要的限定

探针测的是**能力**，不是**可用性**。`fetch()` 和 ES module 在报告里都是 yes，
但在 `asset://` 协议下它们会失败 —— 那是协议限制，不是引擎能力限制。

规范里写的「禁用 ES modules、禁用 fetch()」针对的是 **asset:// 场景**，
**这条依然要遵守**。

---

## 五、对现有代码的直接含义

| 文件 | 问题 | 改法 |
|---|---|---|
| `ulx-html/src/css/components.css` | 大量 `color-mix()` | 换成静态色值或 `@property` + JS |
| 任何用 `:is()` / `:where()` 的 | 静默失效 | 展开成完整选择器 |
| 任何用 `aspect-ratio` 的 | 静默失效 | 用 padding-top 百分比 |
| 任何用裸 `inset:` 的 | 静默失效 | 写 `top/right/bottom/left` |
| 任何用裸 `mask-image:` 的 | 静默失效 | 写 `-webkit-mask-image` |
| 想用 `backdrop-filter` 的 | | **不要加前缀** |

**注意「静默失效」四个字** —— 这些不是报错，是**样式悄悄不生效**。
所以必须有一张表，而不是靠记忆。

---

## 六、复现方法

探针的完整代码与运行方式见本目录的 `_cef-probe.md`。它做一件事：
在真机面板里逐项测能力，通过 `AddFunction` 桥把结果写回 `garrysmod/data/cef_caps.json`。

**一个坑必须记住**：页面内联脚本在解析时执行，而 `DHTML:AddFunction` 要等
`OnDocumentReady` 才注册。**脚本直接调桥会拿到 nil。** 必须轮询等待：

```javascript
var tries = 0;
function deliver() {
  tries++;
  if (window.ulx && typeof ulx.report === "function") { ulx.report(payload); return; }
  if (tries < 100) { setTimeout(deliver, 100); }
}
deliver();
```

我第一次跑就踩了这个，桥写回的是 `{"__error":"no report"}`。

