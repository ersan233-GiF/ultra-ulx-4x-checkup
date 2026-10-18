# 动态背景

**实测结论：能做。`conic-gradient` 可用，`@property` 可用，`filter: blur` 可用，`mix-blend-mode` 可用。**

不能用的是 `color-mix()` 和 `:is()`，下面的写法都避开了。

---

## A. 极光（两个模糊的圆锥渐变在漂移）

```css
.aurora { position: absolute; inset: 0; overflow: hidden; }
/* NOTE: bare inset is NOT supported in CEF 86; write the four sides out. */
.aurora { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow: hidden; }

.aurora::before,
.aurora::after {
  content: "";
  position: absolute;
  width: 60%; height: 60%;
  border-radius: 50%;
  filter: blur(80px);          /* supported */
  opacity: .55;
  will-change: transform;
}
.aurora::before {
  background: conic-gradient(from 180deg, #533afd, #f96bee, #533afd);
  animation: drift-a 18s ease-in-out infinite alternate;
}
.aurora::after {
  background: conic-gradient(from 20deg, #40c980, #3c96f0, #40c980);
  animation: drift-b 24s ease-in-out infinite alternate;
}

/* Only transform and opacity. Animating top/left would relayout every frame. */
@keyframes drift-a { from { transform: translate3d(-10%, -8%, 0) scale(1); } to { transform: translate3d(12%, 10%, 0) scale(1.15); } }
@keyframes drift-b { from { transform: translate3d(14%, 6%, 0) scale(1.1); } to { transform: translate3d(-8%, -12%, 0) scale(1); } }
```

## B. 网格呼吸（一层渐变加一层遮罩）

```css
.mesh {
  background:
    radial-gradient(60% 60% at 20% 20%, rgba(83, 58, 253, .45), transparent 70%),
    radial-gradient(50% 50% at 80% 30%, rgba(249, 107, 238, .35), transparent 70%),
    radial-gradient(70% 70% at 50% 90%, rgba(64, 201, 128, .35), transparent 70%);
  /* Mask must carry the prefix. Bare mask-image tested negative. */
  -webkit-mask-image: radial-gradient(80% 80% at 50% 40%, #000 40%, transparent 100%);
  animation: breathe 12s ease-in-out infinite alternate;
}
@keyframes breathe { from { transform: scale(1); } to { transform: scale(1.08); } }
```

## C. 用 @property 做可过渡的主题色

**这是 CEF 86 上最有价值的一条**：`@property` 实测可用，所以**自定义属性可以参与过渡**。

```css
@property --glow {
  syntax: "<color>";
  inherits: false;
  initial-value: #533afd;
}
.card {
  background: radial-gradient(circle at 50% 0%, var(--glow), transparent 70%);
  transition: --glow 400ms ease;   /* works only because of @property */
}
.card:hover { --glow: #f96bee; }
```

没有 `@property` 的话，上面这个过渡**不会发生** —— 自定义属性默认是离散的。

---

## 性能纪律（不可省）

| 规则 | 为什么 |
|---|---|
| 只动 `transform` 和 `opacity` | 这两样走合成层，不触发布局 |
| 模糊元素加 `will-change: transform` | 提前提升为合成层 |
| 元素数控制在**个位数** | 每个 `blur(80px)` 都是全屏级的像素运算 |
| 提供 `prefers-reduced-motion` 分支 | 实测该媒体查询可用 |
| 面板关闭时**从 DOM 移除** | 否则动画一直在跑 |

```css
@media (prefers-reduced-motion: reduce) {
  .aurora::before, .aurora::after, .mesh { animation: none; }
}
```
