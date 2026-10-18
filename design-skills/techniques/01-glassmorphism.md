# 毛玻璃

**实测结论：能做。`backdrop-filter` 在 CEF 86 上可用，而且必须不加前缀。**

```css
/* This is the one that works. The prefixed form tested negative. */
.glass {
  background: rgba(19, 42, 69, .55);   /* the tint; rgba, not color-mix */
  backdrop-filter: blur(12px) saturate(140%);
  border: 1px solid rgba(255, 255, 255, .10);
  border-radius: var(--radius-lg);
}
```

## 三条硬约束

1. **不要写 `-webkit-backdrop-filter`** —— 实测该引擎里它是 no，写了不生效。
2. **不要用 `color-mix()` 调透明度** —— 实测 no。用 `rgba()` 直接写。
3. **`backdrop-filter` 要有东西可模糊。** 纯色背景上它什么也看不出来。

## 要看清它，底下必须有内容

```html
<div class="bg-layer"></div>   <!-- gradient or image, fixed, z-index 0 -->
<div class="glass"></div>      <!-- z-index 1 -->
```

## 性能

`backdrop-filter` 每帧重算模糊，是这类界面里最贵的一项。用的时候注意：

- 只给**少数几块**用，不要整页铺
- 不要给它加 `transition`，改透明度可以，改 `blur()` 半径很贵
- 面板**关闭时要从 DOM 移除**，不要只 `visibility: hidden`

## GMod 专属注意

CEF 面板的底下是游戏画面，不是网页内容。`backdrop-filter` 模糊的是**面板自己的背景**，
**糊不到游戏画面**。想要那种效果，得把游戏截图当背景图传进页面。

所以「毛玻璃浮在游戏上」这个效果在 GMod 里做不到，除非先截图。
**但面板内部做毛玻璃是可以的** —— 比如浮层盖在列表上。

## 一个 fallback

```css
@supports not (backdrop-filter: blur(1px)) {
  .glass { background: rgba(19, 42, 69, .92); }   /* opaque, still readable */
}
```
