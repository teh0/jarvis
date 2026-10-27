# Discord's theme and style system, read from its real assets (2026-10-27)

Source: Discord's public web client CSS/JS (build `web.33a8a649a2fda558.js`). Asset names found in the desktop cache keys, files fetched from the public CDN; no cached body or user data opened. Every hex is resolved from the real `var()` chains (`--saturation-factor: 1`, `.visual-refresh` on). Resolved values for the 4 themes: `raw/resolved.json`, `raw/all-resolved.txt`; colour presets: `raw/presets.txt`.

## 1. Built-in themes
| UI name | enum | `<html>` classes |
|---|---|---|
| Light | light | `theme-light` |
| **Ash** (Theo's pick) | dark | `theme-dark` |
| Dark | darker | `theme-dark theme-darker` |
| Onyx | midnight | `theme-dark theme-midnight` |

Dark and Onyx sit on top of Ash (later block wins). Each theme block reassigns ~630 semantic tokens, nothing else. Other root classes: `density-*`, `full-motion|reduce-motion`, `low-saturation`, `high-contrast-mode`, `custom-theme-background`, … Inline on `<html>`: font-size %, `--saturation-factor`.

## 2. Token architecture (three layers, no @layer, no utility framework)
1. Primitives on `:root` (~5,600): HSL triplets whose saturation is `calc(var(--saturation-factor,1)*S%)`. Scales `neutral-1..100`, `blurple-*`, `red-new-*`, `green-new-*`, `yellow-new-*`, `blue-new-*`; translucent `--opacity-N` = **#97979f** at N%.
2. Legacy aliases (`primary-*`, `brand-*`) re-pointed by `.visual-refresh`.
3. Semantic tokens per theme: `background-*`, `text-*`, `icon-*`, `border-*`, `interactive-*`, `control-{variant}-{background|border|text}-{default|hover|active}`, `input-*`, `switch-*`, `card-*`, `modal-*`, `chat-*`, `status-*`.

Neutral scale: 1 #ffffff · 2 #fbfbfb · 4 #f3f3f4 · 5 #efeff1 · 10 #dcdcdf · 12 #d4d5d8 · 16 #c5c6ca · 23 #abacb2 · 25 #a4a5ab · 28 #999aa1 · 35 #81828a · 41 #6c6d76 · 47 #595a63 · 60 #3f4048 · 62 #3c3d45 · 64 #393a41 · 66 #36373e · 69 #323339 · 73 #2c2d32 · 76 #28282d · 78 #25262a · 79 #242429 · 82 #202024 · 84 #1d1d21 · 86 #1a1a1e · 92 #121214 · 96 #0a0a0c · 97 #070709 · 100 #000. (n69 = oklch(.322 .011 278), n73 = oklch(.298 .009 277).)

Brand/state: blurple 50 #5865f2 (hover #4452bb, pressed #3a48a3, text #94a8ff); red #d22d39 (text #ffa09b); green #3d9e60 (text #7ecb94); warning #fdb833; link #76aff6; focus #6aa8f4.

## 3. Semantic tokens per theme (Light · Ash · Dark · Onyx)
| token | Light | Ash | Dark | Onyx |
|---|---|---|---|---|
| app-frame | #e8e8ea | #25262a | #070709 | #000 |
| base-lowest | #f3f3f4 | **#2c2d32** | #121214 | #000 |
| base-lower | #fbfbfb | **#323339** | #1a1a1e | #000 |
| base-low | #fbfbfb | **#36373e** | #202024 | #000 |
| surface-high (cards, modals, composer) | #fff | #393a41 | #242429 | #0a0a0c |
| surface-higher | #fff | #3c3d45 | #28282d | #121214 |
| surface-highest | #fff | #3f4048 | #2c2d32 | #17181b |
| text-strong | #28282d | #fff | #fbfbfb | #dcdcdf |
| text-default | #2e2e34 | #f3f3f4 | #efeff1 | #d4d5d8 |
| text-subtle | #595a63 | #c5c6ca | #abacb2 | #96979e |
| text-muted | #6c6d76 | #abacb2 | #96979e | #81828a |
| channel name | #666770 | #999aa1 | #81828a | #7a7b83 |
| interactive hover/active/selected (#97979f at) | 12/16/24% | 12/16/20% | 12/16/20% | 12/20/24% |
| border muted/subtle/normal/strong | 20/28/40/52% | 4/12/20/44% | 4/12/20/44% | 16/20/24/44% |

Blended on Ash #323339: hover #3e3f45, pressed #424349, selected #46474d.
Controls: primary #5865f2; secondary = grey 12/16/20%; danger #d22d39. Sizes xs 22px, sm 30px, md 38px; radius 8; 1px transparent border. Switch 48×24, on #5865f2. Input bg black 8% (Ash).

## 4. Which token paints which region (Ash)
- Window, server rail, title bar, gaps: base-lowest #2c2d32
- Channel list (268px), chat, member list (264px): base-lower #323339
- User bar: base-low #36373e, 1px border-muted, radius 8
- Header 49px: transparent + 1px border-subtle under
- Composer: #393a41; menus/popouts surface-high, hover surface-higher; cards/modals surface-high + border-subtle
- Settings modal: nav base-lower 240px with border-muted on its right; content base-low; nav row radius 8, muted text, hover grey 8%, selected grey 16%; selected swatch `inset 0 0 0 4px #5865f2` + check.

## 5. Saturation, contrast, density
- Saturation: one `--saturation-factor` (0–1) inline on `<html>` multiplies every primitive's saturation; `.low-saturation` at ≤ 0.4.
- Contrast: `.high-contrast-mode` swaps ~205 tokens: opaque borders, text one level lighter (Ash: muted → #d4d5d8, borders subtle → #d4d5d8, strong → #fff).
- Density: `density-compact|default|cozy` remaps the named spacing scale — xs 6/8/10, sm 10/12/16, md 12/16/20, lg 16/20/24, xl 20/24/30, xxl 26/32/40 — and a few row heights (list rows 38/42/48).

## 6. Colour themes (gradients)
`.custom-theme-background` + generated vars (`--custom-theme-background` gradient, primary/secondary colours, base amount 50%, text amount 38%). Two mechanisms:
- (a) A fixed gradient behind everything, each surface covered by a black veil by elevation: lowest .90, lower .85, low .80, chat .80, high .75, higher .70, highest .65 (light: white veils). Surfaces use `var(--background-gradient-x, var(--background-base-x))`.
- (b) Every token colour-mixed in oklab toward a tint (`hsl(H 100% 5%)` for surfaces, ~⅓; `hsl(H' 100% 80–95%)` for text, ~28%).
Dark presets use the Dark base. Presets (stops): see `raw/presets.txt` — Light: Mint Apple, Citrus Sherbert, Retro Raincloud, Hanami, Sunrise, Cotton Candy, Lofi Vibes, Desert Khaki; Dark: Sunset, Chroma Glow, Forest, Crimson Moon, Midnight Blurple, Mars, Dusk, Under the Sea, Retro Storm, Neon Nights, Strawberry Lemonade, Aurora, Sepia, Blurple Twilight.

## 7. Radii, spacing, elevation, motion
Radii 4 / 8 (buttons, rows, user bar) / 12 (panels) / 16 (big modals) / round. Layout: rail 72, channel column 268, members 264, header 49, composer 56, chat avatar 40. Elevation = lightness first; shadows only for floating things (`0 12px 24px` black 24% + 1px white 8% ring). Motion 150/200/100ms, gated by `.full-motion` / `.reduce-motion`.

## 8. How Discord structures its styles
- CSS modules with hashed names, one CSS file per JS chunk; one global token sheet.
- Components use semantic tokens only for colour; spacing via `--space-*`, radii via `--radius-*`.
- Context via ancestor classes (`.theme-light .x`, `.density-compact .x`), not props; optional layers via fallback chains.
- Typography = fixed variants `text-{xxs,xs,sm,md,lg}/{normal,medium,semibold,bold}` (10/12/14/16/20) and `heading-{sm…xxl}` (14/16/20/24/32); colour chosen separately.
- One Button with variants (primary, secondary, critical-primary, critical-secondary, overlay-*), each mapped to `control-*` tokens.
- List rows always use the three interactive layers; text subtle → strong on hover/selection.

## 9. Proposal for Jarvis (Tailwind v4), Ash default
- `:root`: primitives (oklch, chroma × `--saturation-factor`), the #97979f layer colour, radii, spacing.
- `:root, .theme-ash`: semantic tokens (`--bg-base-lowest/lower/low`, `--bg-surface-high/higher/highest`, `--bg-mod-*`, `--interactive-*`, `--text-strong/default/subtle/muted/faint`, `--border-muted/subtle/normal/strong/focus`, `--accent*`, `--danger*`, `--success*`, `--warning*`, `--input-bg`, shadows), each surface wrapped in `color-mix(in oklab, token, var(--tint) var(--tint-amount))` for future colour themes.
- `.theme-dark`, `.theme-onyx` on top of Ash; `.theme-light` own block; `.contrast-high`; `.density-*`.
- `@theme inline`: Tailwind utilities pointing only at semantic tokens.

Mapping current → proposed (Ash): `--shell-rail` #080808 → base-lowest #2c2d32; `--shell-side`, `--shell-main` → base-lower #323339; `--shell-raised` → base-low #36373e; `--shell-hover` → interactive-hover (12%); `--shell-selected` → interactive-selected (20%); `--shell-hairline`, `--shell-card-line`, `--border` → border-subtle; `--shell-card`, `--card`, `--popover` → surface-high #393a41; `--shell-card-meta`, `--muted-foreground` → text-muted #abacb2; `--foreground`, `--reading-foreground` → text-default #f3f3f4; `--strong-foreground` → text-strong; `--secondary-foreground` → text-subtle #c5c6ca; `--ring`, `--state-active` → border-focus #6aa8f4; `--destructive` → danger; `--state-success` → success; `--state-attention` → warning; `--scrim` → black 72%; radii → 4/8/12/16.

## 10. Rules for Jarvis (enforceable)
1. Components never write colour values, only semantic tokens (grep for `#hex`, `rgb(`, `oklch(` outside the token file finds nothing).
2. Hover / pressed / selected = the three translucent layers 12/16/20%, never a new solid grey.
3. Borders are translucent (4/12/20/44%).
4. Elevation by lightness: base-lowest < lower < low; floating surface-high < higher < highest; shadow only for menus, popovers, modals.
5. Four text levels: strong, default, subtle, muted (faint for placeholders only).
6. A theme only reassigns tokens; Dark and Onyx sit on Ash; layout never changes per theme.
7. Spacing by name (xxs…xxl); density remaps names only.
8. Saturation, tint, font scale = inline vars on `<html>`, set in one place.
9. One radius scale 4/8/12/16/round (rows/buttons/inputs 8, panels/popovers 12, big modals 16).
10. Type = fixed size/weight variants: body 12/14/16/20, headings 14/16/20/24/32.
