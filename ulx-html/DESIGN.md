---
version: alpha
name: ultra-ulx-design-system
description: A three-theme admin panel design system for Garry's Mod Ultra ULX. Dark professional default (Stripe-inspired), clean white (Apple-inspired), and warm cream editorial (Claude-inspired). Optimized for 1920×1080 game UI with responsive fallback to 1366×768. All tokens driven by CSS custom properties for instant hot-swap theme switching.

colors:
  # ===== STRIPE (Dark Default) =====
  stripe-primary: "#533afd"
  stripe-primary-press: "#2e2b8c"
  stripe-primary-soft: "#665efd"
  stripe-ink: "#f6f9fc"
  stripe-ink-secondary: "#a8c3de"
  stripe-ink-muted: "#64748d"
  stripe-canvas: "#0d253d"
  stripe-surface: "#132a45"
  stripe-surface-elevated: "#1a3559"
  stripe-hairline: "#1e3a5f"
  stripe-accent: "#f96bee"
  stripe-success: "#5db872"
  stripe-warning: "#d4a017"
  stripe-error: "#ea2261"

  # ===== APPLE (Clean White) =====
  apple-primary: "#0066cc"
  apple-primary-press: "#004499"
  apple-primary-soft: "#2997ff"
  apple-ink: "#1d1d1f"
  apple-ink-secondary: "#333333"
  apple-ink-muted: "#7a7a7a"
  apple-canvas: "#ffffff"
  apple-surface: "#f5f5f7"
  apple-surface-elevated: "#fafafc"
  apple-hairline: "#e0e0e0"
  apple-accent: "#2997ff"
  apple-success: "#34c759"
  apple-warning: "#ff9500"
  apple-error: "#ff3b30"

  # ===== CLAUDE (Warm Cream) =====
  claude-primary: "#cc785c"
  claude-primary-press: "#a9583e"
  claude-primary-soft: "#e6dfd8"
  claude-ink: "#141413"
  claude-ink-secondary: "#3d3d3a"
  claude-ink-muted: "#6c6a64"
  claude-canvas: "#faf9f5"
  claude-surface: "#f5f0e8"
  claude-surface-elevated: "#efe9de"
  claude-hairline: "#e6dfd8"
  claude-accent: "#5db8a6"
  claude-success: "#5db872"
  claude-warning: "#d4a017"
  claude-error: "#c64545"

typography:
  # Shared font stacks (themes differ only by which font is primary)
  font-display-stripe: "'Inter', 'SF Pro Display', system-ui, -apple-system, sans-serif"
  font-body-stripe: "'Inter', 'SF Pro Text', system-ui, -apple-system, sans-serif"
  font-display-apple: "'SF Pro Display', system-ui, -apple-system, sans-serif"
  font-body-apple: "'SF Pro Text', system-ui, -apple-system, sans-serif"
  font-display-claude: "'Cormorant Garamond', 'EB Garamond', 'Times New Roman', serif"
  font-body-claude: "'Inter', system-ui, -apple-system, sans-serif"
  font-mono: "'JetBrains Mono', 'Cascadia Code', 'Fira Code', 'Consolas', monospace"

  # Fluid sizes: clamp(min, preferred, max)
  size-hero: "clamp(24px, 3vw, 48px)"
  size-title: "clamp(18px, 2.2vw, 28px)"
  size-subtitle: "clamp(15px, 1.8vw, 20px)"
  size-body: "clamp(13px, 1.5vw, 15px)"
  size-caption: "clamp(11px, 1.2vw, 13px)"
  size-code: "clamp(12px, 1.4vw, 14px)"
  size-button: "clamp(13px, 1.5vw, 14px)"
  size-nav: "clamp(12px, 1.3vw, 13px)"

  weight-light: 300
  weight-regular: 400
  weight-medium: 500
  weight-semibold: 600
  weight-bold: 700

  lineheight-tight: 1.1
  lineheight-normal: 1.4
  lineheight-relaxed: 1.55
  lineheight-code: 1.6

rounded:
  none: 0px
  xs: 4px
  sm: 6px
  md: 8px
  lg: 12px
  xl: 16px
  pill: 9999px

spacing:
  xxs: 2px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 32px
  section: 48px

components:
  sidebar:
    width: "240px"
    width-collapsed: "48px"
    transition: "250ms cubic-bezier(0.4, 0, 0.2, 1)"
  topbar:
    height: "48px"
  statusbar:
    height: "28px"
  button-primary:
    padding: "8px 16px"
    height: "36px"
    transition: "150ms ease"
  button-icon:
    size: "36px"
  input:
    padding: "8px 12px"
    height: "36px"
  card:
    padding: "20px"
  table-row:
    height: "40px"
---
# Ultra ULX Design System

## Overview

A three-theme admin panel UI for Garry's Mod, built for 1920×1080 desktop gaming with responsive fallback to 1366×768. The system uses **CSS custom properties as the single source of truth** — every color, font, spacing, and animation is a variable. Theme switching is a one-line attribute change (`data-theme`), with a 400ms CSS transition for smooth color morphing.

The three themes form a complete mood spectrum:
- **Stripe (Dark)** — Professional, data-dense, low eye strain for long admin sessions
- **Apple (White)** — Clean, high contrast, ideal for daytime or bright environments
- **Claude (Cream)** — Warm, editorial, reduced blue light for late-night administration

Each theme inherits from a shared skeleton. Only color and font-family variables differ between themes. Spacing, sizing, rounding, and animation tokens are universal.

## Architecture

### CSS Variable Hierarchy

```
:root (shared defaults)
  ├── [data-theme="stripe"]  → overrides color + font vars
  ├── [data-theme="apple"]   → overrides color + font vars
  └── [data-theme="claude"]  → overrides color + font vars
```

```css
/* Shared: spacing, radii, transitions — same for all themes */
:root {
  --spacing-xs: 4px;
  --spacing-sm: 8px;
  --radius-md: 8px;
  --transition-fast: 150ms ease;
  /* ... */
}

/* Theme-specific: colors + fonts only */
[data-theme="stripe"] {
  --color-primary: #533afd;
  --color-canvas: #0d253d;
  --font-body: 'Inter', sans-serif;
  /* ... */
}
```

### Hot Reload Guarantee
- **Color changes**: instant via CSS variable reassignment — no DOM rebuild
- **Font changes**: instant via CSS variable reassignment — `font-family: var(--font-body)`
- **Animation intensity**: controlled by `--motion-duration` variable; set to `0s` = all animations disabled
- **Scale factor**: `--viewport-scale` (0.7–1.0) computed by JS on resize, applied as `transform: scale(var(--viewport-scale))` to the app container

### Performance Budget (GMod CEF)
- Target: 60fps on Chromium ≤ 85
- Only `transform` + `opacity` animated (GPU-composited)
- No `box-shadow` transitions, no `filter` animations
- `will-change` applied on hover/active only, removed after animation ends
- Debounced resize handlers at 200ms
- All heavy JS offloaded to `requestIdleCallback` where available

## Colors

### Stripe (Dark Default)
- **Primary**: Electric Indigo `#533afd` — the sole CTA accent. One primary action per visible area.
- **Canvas**: Deep Navy `#0d253d` — dark enough to not glare, blue enough to not feel like a void.
- **Surface**: `#132a45` — slightly lighter than canvas for cards and panels.
- **Ink**: `#f6f9fc` — near-white with a cool tint, never pure `#fff`.
- **Accent**: Magenta `#f96bee` — rare decorative accent, never a button.

### Apple (Clean White)
- **Primary**: Action Blue `#0066cc` — the ONLY interactive color. No second accent exists.
- **Canvas**: Pure White `#ffffff` — full-bleed product-tile aesthetic.
- **Surface**: Parchment `#f5f5f7` — Apple's signature off-white, 4% darker than canvas.
- **Ink**: Near-Black `#1d1d1f` — warm-dark, never pure `#000`.

### Claude (Warm Cream)
- **Primary**: Warm Coral `#cc785c` — the Anthropic signature. Warm, humanist, deliberately not blue.
- **Canvas**: Tinted Cream `#faf9f5` — distinctly warm, never cool white.
- **Surface**: Soft Cream `#f5f0e8` — card backgrounds, one step above canvas.
- **Ink**: Warm Dark `#141413` — near-black with warm undertone.

## Typography

### Font Philosophy
- **Stripe**: Inter at weight 300/400 — thin, editorial, data-precise. `ss01` stylistic set enabled.
- **Apple**: SF Pro Display (headings) + SF Pro Text (body) — weight 600 for display, 400 for body. Not Inter.
- **Claude**: Cormorant Garamond serif for display + Inter sans for body — literary editorial voice.

### Fluid Sizing
All font sizes use `clamp()` to scale between 1366px and 1920px viewports:
- Hero: `clamp(24px, 3vw, 48px)`
- Body: `clamp(13px, 1.5vw, 15px)`
- Caption: `clamp(11px, 1.2vw, 13px)`

### Tabular Figures
Any cell showing numeric data (player counts, ban durations, SteamID64) uses `font-variant-numeric: tabular-nums` for aligned columns.

## Layout

### Base Grid
- Sidebar: 240px (collapsible to 48px)
- Topbar: 48px
- Statusbar: 28px
- Content: remaining viewport minus sidebar + topbar + statusbar

### Spacing Scale
Base unit 4px: 2, 4, 8, 12, 16, 24, 32, 48px. No values outside this scale.

### Responsive Breakpoints
- ≥ 1920px: Full scale (1.0)
- 1366–1919px: Scale 0.85
- 1024–1365px: Scale 0.75, sidebar auto-collapsed
- < 1024px: Mobile mode, sidebar as overlay

## Animation

### Duration Tokens
```css
--duration-instant: 0ms;      /* No animation mode */
--duration-micro: 100ms;      /* Button press */
--duration-fast: 150ms;       /* Hover feedback */
--duration-normal: 250ms;     /* Sidebar collapse */
--duration-slow: 400ms;       /* Theme switch */
```

### Easing Tokens
```css
--ease-standard: cubic-bezier(0.4, 0, 0.2, 1);   /* Material standard */
--ease-decelerate: cubic-bezier(0, 0, 0.2, 1);     /* Enter */
--ease-accelerate: cubic-bezier(0.4, 0, 1, 1);     /* Exit */
--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);  /* Modal pop */
```

### GPU Performance Rules
1. Only animate `transform` and `opacity`
2. `will-change: transform` added on `:hover`, removed after `transitionend`
3. All keyframes use `transform` exclusively — no `top/left/width/height`
4. `prefers-reduced-motion: reduce` disables all animations

### Animation Intensity Levels (xgui setting)
- **Off**: `--duration-*` = `0ms`, no transitions
- **Simple**: Only `opacity` fades, no positional transforms
- **Full**: All animations enabled (default)

## Components

### Sidebar
- Width: `var(--sidebar-width)` (240px) or `var(--sidebar-width-collapsed)` (48px)
- Transition: `width 250ms var(--ease-standard)`
- Items: icon + label (label hidden when collapsed)
- Active state: `var(--color-primary)` left border, `var(--color-surface-elevated)` background
- Hover: `translateX(2px)` micro-shift + background fade

### Topbar
- Fixed top, full width minus sidebar
- Contains: module title (left) + search trigger (center-right) + theme selector (right) + close button (far right)
- Frosted glass effect: `backdrop-filter: blur(12px)` with 85% canvas opacity

### Content Area
- Scrollable, padded with `var(--spacing-xl)`
- Module content injected via JS, not iframes
- Smooth crossfade (200ms opacity) on module switch

### Cards
- Background: `var(--color-surface)`, border: 1px `var(--color-hairline)`
- Radius: `var(--radius-lg)` (12px)
- Padding: `var(--card-padding)` (20px)
- Hover: `translateY(-2px)` + subtle border highlight (no shadow!)

### Tables
- Row height: 40px
- Alternating row colors: canvas → surface → canvas → surface
- Header: uppercase caption at `var(--color-ink-muted)`, sticky on scroll
- Data cells: `font-variant-numeric: tabular-nums`

### Buttons
- Primary: filled `var(--color-primary)`, white text, `var(--radius-md)`, `scale(0.97)` on press
- Secondary: transparent with 1px primary border
- Ghost: transparent, border only on hover
- Press feedback: `transform: scale(0.97)` + `transition: 100ms var(--ease-standard)`

### Inputs
- Height: 36px, radius: `var(--radius-sm)`, border: 1px `var(--color-hairline)`
- Focus: border → `var(--color-primary)`, 3px primary-at-15% outer glow
- Placeholder: `var(--color-ink-muted)`

### Modal / Dialog
- Center-screen, backdrop: canvas-at-60% + `backdrop-filter: blur(4px)`
- Spring entrance: `cubic-bezier(0.34, 1.56, 0.64, 1)` 300ms
- Exit: `opacity` fade 150ms
- Close on backdrop click, Escape key, or close button

## Do's and Don'ts

### Do
- Use `var(--color-*)` for every color reference — never hardcode hex
- Animate only `transform` + `opacity` for GPU compositing
- Use `clamp()` for all font sizes — responsive without media queries
- Keep one primary CTA per visible panel
- Use `tabular-nums` on all numeric data cells
- Debounce resize handlers at 200ms
- Test at 1366×768 (worst case) before 1920×1080

### Don't
- Don't use `box-shadow` for elevation — use surface color contrast instead
- Don't animate `width`, `height`, `top`, `left`, `margin`, `padding` — these trigger layout
- Don't use `will-change` as a permanent property — mount on hover, unmount after transition
- Don't hardcode font sizes in px — always use `var(--size-*)` or `clamp()`
- Don't use external CDN fonts — bundle or system-fallback only
- Don't set body font at 16px — use 15px for data-dense admin UI (Apple's 17px is for reading, not scanning)
