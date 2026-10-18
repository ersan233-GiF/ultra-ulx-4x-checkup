# 高设计开关与控件

**实测结论：纯 CSS 即可，无特殊依赖。** 下面每个都避开了 CEF 86 不支持的 `:is()`、
`aspect-ratio`、`color-mix()`。

---

## 一、开关（switch）

```html
<label class="sw">
  <input type="checkbox" checked>
  <span class="sw-track"><span class="sw-knob"></span></span>
  <span class="sw-label">启用</span>
</label>
```

```css
.sw { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; user-select: none; }
.sw input { position: absolute; opacity: 0; width: 0; height: 0; }

.sw-track {
  position: relative;
  width: 36px; height: 20px;          /* fixed size, not aspect-ratio */
  border-radius: 9999px;
  background: var(--color-hairline);
  transition: background 200ms cubic-bezier(.4, 0, .2, 1);
  flex: none;
}
.sw-knob {
  position: absolute; top: 2px; left: 2px;
  width: 16px; height: 16px;
  border-radius: 50%;
  background: #fff;
  transform: translate3d(0, 0, 0);
  transition: transform 200ms cubic-bezier(.34, 1.56, .64, 1);   /* spring */
}
.sw input:checked + .sw-track { background: var(--color-primary); }
.sw input:checked + .sw-track .sw-knob { transform: translate3d(16px, 0, 0); }
.sw input:focus-visible + .sw-track { box-shadow: 0 0 0 3px rgba(83, 58, 253, .35); }
.sw input:disabled + .sw-track { opacity: .45; }
```

**关键点**：旋钮用 `translate3d` 而不是改 `left` ✓ 弹簧缓动用 `cubic-bezier(.34,1.56,.64,1)` ✓

## 二、勾选框

```css
.cb { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; }
.cb input { position: absolute; opacity: 0; }
.cb-box {
  width: 18px; height: 18px;
  border: 1.5px solid var(--color-hairline);
  border-radius: 4px;
  display: flex; align-items: center; justify-content: center;
  transition: background 150ms ease, border-color 150ms ease;
}
/* The tick is a rotated box border; no icon font, no image. */
.cb-box::after {
  content: "";
  width: 5px; height: 9px;
  border: solid #fff; border-width: 0 2px 2px 0;
  transform: rotate(45deg) scale(0);
  transition: transform 150ms cubic-bezier(.34, 1.56, .64, 1);
  margin-top: -2px;
}
.cb input:checked + .cb-box { background: var(--color-primary); border-color: var(--color-primary); }
.cb input:checked + .cb-box::after { transform: rotate(45deg) scale(1); }
```

## 三、单选

```css
.rd-dot {
  width: 18px; height: 18px; border-radius: 50%;
  border: 1.5px solid var(--color-hairline);
  display: flex; align-items: center; justify-content: center;
}
.rd-dot::after {
  content: ""; width: 8px; height: 8px; border-radius: 50%;
  background: var(--color-primary);
  transform: scale(0);
  transition: transform 180ms cubic-bezier(.34, 1.56, .64, 1);
}
.rd input:checked + .rd-dot { border-color: var(--color-primary); }
.rd input:checked + .rd-dot::after { transform: scale(1); }
```

## 四、分段控件（segmented）

```css
.seg { position: relative; display: inline-flex; padding: 3px; border-radius: 8px; background: var(--color-surface); }
.seg-thumb {
  position: absolute; top: 3px; left: 3px; bottom: 3px;
  border-radius: 6px; background: var(--color-surface-elevated);
  transition: transform 220ms cubic-bezier(.22, 1, .36, 1), width 220ms cubic-bezier(.22, 1, .36, 1);
  box-shadow: none;
}
.seg button { position: relative; z-index: 1; height: 28px; padding: 0 14px; background: none; border: 0; color: var(--color-ink-muted); }
.seg button[aria-selected="true"] { color: var(--color-ink); }
```

滑块用 JS 设 `transform: translateX()` 和 `width` —— **这是唯一允许动 width 的场合**，
因为它是控件本身的一部分，且只在切换时动一次。

## 五、滑杆

```css
input[type="range"] { -webkit-appearance: none; appearance: none; height: 4px; border-radius: 9999px; background: var(--color-hairline); }
/* The thumb pseudo element needs the webkit name here; there is no standard one in this engine. */
input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px; height: 16px; border-radius: 50%;
  background: var(--color-primary);
  transition: transform 120ms ease;
}
input[type="range"]:active::-webkit-slider-thumb { transform: scale(1.2); }
```

---

## 通用纪律

1. **控件尺寸写死，不用 `aspect-ratio`** —— 实测不支持。
2. **位移一律 `translate3d`**，不改 `left` / `top`。
3. **原生 input 隐藏但保留**（`opacity: 0` 而不是 `display: none`），否则键盘与辅助技术用不了。
4. **`:focus-visible` 必须有可见环**，实测该伪类在这个引擎上可用。
5. **弹簧缓动只用在控件上**，面板级动效用 `--ease-standard`。
