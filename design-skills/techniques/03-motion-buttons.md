# 动效按钮

**实测结论：能做。`transform`、`will-change`、Web Animations API 全部可用，`@property` 可用。**

---

## 一、基础：只有两样东西能安全地动

`transform` 和 `opacity`。动 `width` / `height` / `top` / `left` / `margin` / `padding`
每帧都会触发布局重算。

```css
.btn {
  height: 36px;
  padding: 0 16px;
  border: 1px solid var(--color-hairline);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-ink);
  transform: translate3d(0, 0, 0);
  transition: transform 100ms ease, background 150ms ease, border-color 150ms ease;
}
.btn:hover  { background: var(--color-surface-elevated); transform: translate3d(0, -2px, 0); }
.btn:active { transform: scale(.97); }        /* press feedback */
.btn:focus-visible { box-shadow: 0 0 0 3px rgba(83, 58, 253, .35); }
```

**不要给 `box-shadow` 加过渡** —— 它每帧重绘。要浮起来就用 `transform`。

## 二、光泽扫过（不用图片，不用遮罩）

```css
.btn-sheen { position: relative; overflow: hidden; }
.btn-sheen::after {
  content: "";
  position: absolute; top: 0; left: -60%; width: 40%; height: 100%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.28), transparent);
  transform: translate3d(0, 0, 0);
  transition: transform 480ms cubic-bezier(.22, 1, .36, 1);
  pointer-events: none;
}
.btn-sheen:hover::after { transform: translate3d(400%, 0, 0); }
```

## 三、边框流光（用 @property 让角度可过渡）

```css
@property --ang { syntax: "<angle>"; inherits: false; initial-value: 0deg; }
.btn-ring {
  position: relative;
  background: var(--color-surface);
  border: 1px solid transparent;
}
.btn-ring::before {
  content: "";
  position: absolute; top: -1px; right: -1px; bottom: -1px; left: -1px;
  border-radius: inherit;
  padding: 1px;
  background: conic-gradient(from var(--ang), transparent 60%, var(--color-primary));
  /* Mask needs the prefix in this engine. */
  -webkit-mask-image: linear-gradient(#000 0 0), linear-gradient(#000 0 0);
  -webkit-mask-clip: content-box, border-box;
  -webkit-mask-composite: xor;
  animation: spin 3s linear infinite;
  pointer-events: none;
}
@keyframes spin { to { --ang: 360deg; } }
```

## 四、图标按钮的微交互

```css
.icon-btn svg { transition: transform 200ms cubic-bezier(.22, 1, .36, 1); }
.icon-btn:hover svg { transform: scale(1.12) rotate(-4deg); }
.icon-btn:active svg { transform: scale(.92); }
```

配合内联 SVG（`currentColor`）就能自动跟随主题色。

## 五、加载态

```css
.btn[data-loading] { color: transparent; pointer-events: none; }
.btn[data-loading]::after {
  content: ""; position: absolute; top: 50%; left: 50%;
  width: 14px; height: 14px; margin: -7px 0 0 -7px;
  border: 2px solid rgba(255,255,255,.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin-cw .7s linear infinite;
}
@keyframes spin-cw { to { transform: rotate(360deg); } }
```

---

## 时长与缓动（照抄规范）

```css
--duration-micro: 100ms;    /* press */
--duration-fast: 150ms;     /* hover */
--duration-normal: 250ms;   /* panel */
--duration-slow: 400ms;     /* theme */

--ease-standard: cubic-bezier(.4, 0, .2, 1);
--ease-spring: cubic-bezier(.34, 1.56, .64, 1);
```

## 动效强度开关

规范要求 Off / Simple / Full 三档。实现方式是**一个变量**：

```css
:root { --motion: 1; }
[data-motion="off"]    { --motion: 0; }
[data-motion="simple"] { --motion: 0; }   /* plus a rule that kills transforms */

@media (prefers-reduced-motion: reduce) { :root { --motion: 0; } }
```

更干净的做法：把三档写成三组 `--duration-*`，动效代码只引用变量，
**切换档位不需要改任何一条规则**。
