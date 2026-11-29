---
name: throughput-design
description: The Throughput design system — tokens, components, motion, gestures, iconography and the screenshot verification loop. Load before changing or adding ANY user-facing part of the game (HUD, dock, menus, sheets, dialogs, pickers, canvas visuals, new buildings/items/levels).
---

# Throughput design system

Throughput should be known for how it feels: calm, tactile, icon-first, never a wall of text.
Every screen is built from the same few components in `design/system.css` + `design/ui.js`.
If something new does not fit an existing component, extend the component — never hand-style a one-off.

Files:
- `design/system.css` — tokens (`:root`) and every component's CSS. The only place colors, sizes, radii, motion live.
- `design/ui.js` — `window.UI`: glyph icons, sheet, modal, popover, toast, item picker, stars, sound, haptics, number tweening.
- `game.js` — game logic + screens composed from `UI`. Canvas colors come from `PAL`, which reads the CSS tokens at boot.
- `tools/shoot.js` — screenshot every screen at phone + desktop sizes for the verification loop below.

## 1. Principles (each is checkable)
1. **Icon → number → word.** No on-screen sentence over 6 words. Anything longer lives behind an `(i)` popover (`UI.info()`).
2. **Thumb owns the bottom.** Building, rotating, undoing, confirming happen in the bottom 40% (tray + dock + sheet footers). The top HUD is for reading, plus pause/menu/book.
3. **Nothing pops.** Every surface enters and exits with motion (see §4). Never toggle `hidden`/`display` on visible UI without the component's transition.
4. **One surface at a time.** At most one sheet or one modal (+ toasts). Opening another replaces the current one. Never stack.
5. **Same job, same component.** 3 button kinds, 1 sheet, 1 modal, 1 popover, 1 toast, 1 item picker. Close is always the ✕ icon button at the sheet's top-right.
6. **Forgiving.** Undo is always one tap away; confirm dialogs only for irreversible spending (land, research) or erasing progress.
7. **Never color alone.** Item categories = shape + color; status = glyph + color.
8. **Show the factory.** At rest UI covers ≤ 30% of a phone screen. Map gets the rest.
9. **Every tap answers** with motion, sound, or a toast within 100 ms.

## 2. Tokens (`design/system.css :root`)
- Surfaces: `--bg-0` map void · `--surface-1` HUD/dock · `--surface-2` sheets/cards · `--surface-3` cells, secondary buttons · `--surface-4` pressed/hover. Elevation = lighter surface, plus `--shadow-float` on floating layers.
- Lines: `--line`, `--line-2`. Text: `--text-1` (primary), `--text-2` (secondary), `--text-3` (disabled; never for content).
- Accent: `--accent` (safety amber) only for: primary button, selection ring, goal progress, stock counts. `--accent-ink` for text on accent.
- Semantic (always with a glyph): `--good` ✓, `--warn` ▲, `--bad` ✕. `--info` for neutral info glyphs. `--filter` (teal) = splitter filters.
- Item categories: `--cat-ore`, `--cat-smelt`, `--cat-part`, `--cat-adv` (Okabe-Ito based, colorblind safe).
- Type: `--font-display` (Chakra Petch: logo, titles, big numbers) · `--font-ui` (Inter everywhere else, `tabular-nums` for numbers). Scale: `--fs-cap 12` · `--fs-label 13` · `--fs-body 15` · `--fs-h3 17` · `--fs-num 20` · `--fs-title 24` · `--fs-hero 36`. Nothing under 11px (canvas tile labels excepted).
- Space (4-based): `--s1 4` `--s2 8` `--s3 12` `--s4 16` `--s5 24` `--s6 32` `--s7 48`. Component padding 12/16, gaps 8.
- Radius: `--r-sm 8` cells/chips · `--r-md 12` buttons/cards/tool slots · `--r-lg 20` sheet top, modal · `--r-full` pills/icon buttons.
- Targets: `--hit 44` minimum hit area; `--btn-h 48` buttons; tool slots 56.
- Motion: `--ease-out` (enter) `cubic-bezier(.05,.7,.1,1)` · `--ease-in` (exit) `cubic-bezier(.3,0,.8,.15)` · `--ease-std` `cubic-bezier(.2,0,0,1)` · `--ease-spring` `cubic-bezier(.34,1.56,.64,1)`. Durations `--t-press 80` · `--t-fast 140` · `--t-pop 180` · `--t-tray 220` · `--t-sheet 300` (exit ≈ 80%) · `--t-screen 360`. Nothing over 400 ms.
- Layers (z): map 0 · HUD/dock 10 · tray 20 · sheet 30 · popover/toast 40 · modal 50.

## 3. Layout (portrait phone first; desktop uses the same structure)
```
┌─────────────── HUD (one row, surface-1) ───────────────┐
│ [stock pill → book] [goal chips … scroll-x] [2×][▶/❚❚][⋯] │  goal chip tap → goals sheet
├──────────────────────── playfield ─────────────────────┤  canvas fits the stage (fixed maps)
│            (status pill: Paused, top-center)           │  or fills it (Long Haul camera)
│                                                        │
│          ( context card: selection / tool option )     │  floats above the FABs, or at the top
│ (↶ undo)                                   (rotate ↻)  │  when the selection sits low on screen
├────────────────────── dock (64px) ─────────────────────┤
│ [Select] | [Belt][Drill][Smelter]… scroll-x | [Remove] │
└────────────────────────────────────────────────────────┘
```
- Budget: on a 390×664 phone the map gets ≥ 75% of the screen (verified by `tools/shoot.js`).
- Undo and Rotate are 48px floating buttons in the playfield's bottom corners (thumb reach).
- The context card only exists when there is something to say: a selected building (icon, name, status pill → details, configure chip, remove), the assembler recipe chip, the splitter sides chip, or the remove hint.
- Safe areas: the publish skeleton pads `:root` top/bottom; fixed layers (sheets, screens) add `env(safe-area-inset-*)` themselves. Side gutters use `--gutter` / `--gutter-r`.
- Desktop: identical structure; the dock and sheets cap at `--maxw` (640px) and center; tool slots show their keyboard key.

## 4. Components (use these, nothing else)
| Component | API / class | Rules |
|---|---|---|
| Button | `.btn .btn--primary/--secondary/--ghost/--danger` | 48px tall, one primary per surface, primary is right-most in a footer, press = scale .96 over `--t-press` |
| Icon button | `.icon-btn` (44) `.icon-btn--lg` (52) | always `aria-label`; glyph via `UI.icon()` |
| Stat pill | `.pill` | glyph + tabular number; numbers tween (`UI.tweenNumber`) |
| Chip | `.chip`, `.chip.is-selected` | 36px; selectable chips get a check glyph when selected |
| Segmented | `.seg` + `.seg__btn.is-active` | 2–4 segments, sliding thumb |
| Sheet | `UI.sheet({title, icon, body, foot, size})` | the only container for menus, pickers, shop, brief, editors. Handle + ✕, scrim, drag down to dismiss, slides from bottom |
| Modal | `UI.modal({icon, title, body, actions})` | results, irreversible spend, erase. Title ≤ 4 words, ≤ 2 actions |
| Popover | `UI.info(anchor, html)` | anchored to an `(i)` button; ≤ 3 short lines |
| Toast | `UI.toast(glyph, text)` | top-center under HUD, ≤ 5 words, 2.5 s, one at a time |
| Item picker | `UI.itemPicker({items, selected, any, locked, inputs, onPick})` | grid grouped by category with sticky headers; 64px cells; selected = accent ring + check; locked = silhouette + lock |
| Tool slot | `.tool` in `.dock` | icon + short label; active = raised plate + accent ring; locked = 40% + lock glyph |
| Context card | `#trayCtx` (`.ctx`) | floating glass pill; selection or tool option only; cross-fades on change |
| FAB | `.fab` | 48px floating round button on the playfield (undo, rotate) |
| Row list | `.rows > .row` | menu/settings rows: glyph · label · trailing value/chevron, 56px |
| Stars | `UI.stars(n, {animate})` | three star glyphs, filled = accent, empty = line |
| Production tree | `planHTML(item, rate, counts)` | indented recipe tree with machine icon × count; used in the goals sheet and the planner |
| World switcher | `.world-tabs` + `UI.seg` on the outpost map | one segment per planet (`WORLDS`), stars per world, locked worlds show a lock and toast |
| Research tree | `researchTreeHTML()` + `.rdetail` | nodes on a tier grid, curved connectors; states open / active (progress ring) / done / locked |

## 5. Gestures
- Tap = place (build tool) / select (anything else) / open a dialog only through explicit buttons.
- Tapping an existing building with any tool **selects** it → tray shows its actions (configure, rotate, delete) — the same everywhere.
- Drag with belt tool = a ghost path that follows the finger; dragging back over it shortens it; belts are built on release (one undo step). Drag with other build tools = paint. Drag with Delete = erase.
- Choosing the Assembler tool opens the recipe picker first; the dock slot shows the recipe it will build.
- The selection card is anchored beside the selected machine (above it, or below when there is no room) with an arrow pointing at it.
- Dock tools activate on pointer-up with a 12px wobble allowance; never smooth-scroll the dock (it swallows the next tap on iOS).
- Long Haul: drag with Select = pan; two fingers = pan + pinch zoom; a second finger cancels the first finger's action.
- Aim, don't cycle: press a directional machine (new or existing) and drag toward a side to point its output there; dragging the Rotate FAB aims the selection or the next placement. Tapping the FAB still cycles.
- Undo is the bottom-left floating button, always visible; keeps 60 steps.
- Long-press a dock tool (450 ms) for its `(i)` explanation.
- Hold a building still for 380 ms to lift it; drag and release to move it (keeps recipe, filters, direction; one undo step). A quick press-drag on a machine still aims it.
- Surfaces ignore clicks for 280 ms after opening (prevents the tap that opened them from pressing a button inside).
- Feedback: `UI.sound(name)` (tick, place, remove, bad, deliver, win, dig, lift, drop, path) + `UI.haptic()` on Android.
- Factory sound: machines call `msfx(b,name)` on each finished cycle (drill, smelt, craft, stamp for advanced, pack, lab) — on-screen only, rate-limited per kind, max 4/s, quiet (texture under UI sounds). `UI.ambient(work,belts)` sets a hum + belt rattle from activity. All audio runs through one compressor bus. Settings → Machine sounds turns these off without muting UI sounds.

## 6. Iconography
- **UI glyphs** (`UI.icon(name)`): 24-grid, 2px stroke, round caps/joins, `currentColor`. One per concept — reuse, don't redraw.
- **Item icons** (`drawItem` in `game.js`): shape = category, fill = item color, one dark interior detail.
  - Ore → rough chunk · Smelted → ingot bar · Part → hexagon plate · Advanced → rounded diamond.
  - New items must pick a category and a distinct fill color + interior glyph.
- **Buildings** (canvas): top-down, rounded plate `--r` 6, light from top-left (top highlight, bottom shade), output side marked with a nub arrow. Status dots: red = output jammed, amber = drill idle.
- **Splitter filter** sides always show the filter item on the map (teal ring).

## 7. Motion recipes
- Sheet: translateY(100%)→0 `--t-sheet --ease-out`, scrim 0→1 in parallel; exit 80% duration `--ease-in`.
- Modal/popover: scale .92→1 + fade, origin = trigger/center, `--t-pop`.
- Toast: translateY(-8px)+fade in, auto-out.
- Tray content: cross-fade + 6px rise, `--t-tray`.
- Grid cells / list rows: 20 ms stagger, capped at 8.
- Canvas: building placement pop (0.6→1.08→1, 220 ms), removal shrink + fade (160 ms), invalid ghost shake (±4px, 180 ms), hub pulse on delivery, selection ring breathing.
- `prefers-reduced-motion` or Settings → Reduce motion: fades only, no pops/shakes/stagger.

## 8. Copy
- Labels are nouns ("Drill", "Splitter"), actions are verbs ("Start", "Claim", "Retry").
- Numbers carry the meaning: `★ 20s`, `★ 145 parts`, `12/20`. Never `$` — there is no money.
- Story lines (dispatch) ≤ 12 words. Mechanics explanations go in `(i)`.

## 9. Verification loop (mandatory before publishing UI changes)
1. `node tools/shoot.js` → screenshots of every screen at iPhone 13 (390×664) and desktop (1360×900) in the scratchpad `shots/` folder; it also prints layout lint: elements narrower/shorter than 44px that are interactive, horizontal overflow, text clipped (`scrollWidth > clientWidth`), and surfaces taller than the viewport.
2. Open the screenshots and check: alignment to the 4px grid, consistent padding in repeated items, no truncation, no overlap, nothing under the HUD/dock, primary button reachable without scrolling, map ≥ 60% of the phone screen in play.
3. Fix, re-shoot once, then publish.

## 10. Economy (resources are the currency)
- Buildings cost items from the **stockpile** (`BCOST`); every delivery to the hub adds to it; removing refunds in full. Show costs as `.bundle` chips (item icon + count); `.is-short` (red) when the stockpile can't cover it.
- HUD stock pill shows the active tool's cost items (have counts, red if short), else plate + wire.
- Rewards (orders, contracts, milestones, land) are item bundles, never cash.
- Research and upgrades are paid in **data packs** (pack1 Basic, pack2 Logic, pack3 Optic — category `res`, flask icon with tier dots) crafted by assemblers and fed into **Labs**. One project at a time (`S.resActive`). Labs show a flask with fill + progress bar.
- Outposts score a **parts par** (sum of building costs), shown with the grid glyph.

## 11. Rates and ratios (keep numbers whole)
- Drill 30/min · plate & wire smelter 60/min (= 2 drills) · glass smelter 30/min (= 1 drill).
- Assemblers: gear, circuit, frame 30/min · battery 20 · lens, motor, optic 15 · drone 10 · robot 7.5.
- Science chains: Basic = plate + wire · Logic = Basic + circuit · Optic = Logic + lens + motor.
- 1-2 inputs for parts and mid tiers; only the top tier (drone, robot, Optic Data) takes 3. An assembler takes from all three non-output sides, or from one mixed belt.
- Outpost goals are shaped so the clean build's machine count climbs: 3 → 37 across the 16 outposts (print with parFor's L._m).
- Machine details show output/min and a feed line per input: rate/min ← machine × count (`feedHTML`).
- Outpost pars come from `parFor(L)`, never hand-typed: enough final machines to make each goal in ~2.5 min, inputs sized by ratio; time = dig + chain fill + production + 15 s per machine (calibrated on real phone runs); parts = 75% of the clean estimate.
- Worlds are chapters (`WORLD_DEF`): each has one map size, one terrain theme and a tech tier. Kessa IV 11×16 basics (plate→circuit, frame, lens; splitter, tunnel, storage) · Vara 13×19 desert, machines (motor, battery, optic, Basic/Logic Data; depot) · Halcyon 16×24 frost, automation (drone, robot, Optic Data). Worlds after the first use the pan/zoom camera; every outpost has a starter iron + copper seam by the hub. Goals only use tech unlocked so far; the map shows a tech strip and a first-visit 'New tech' card. Outpost records carry `v:REC_V`; older ones count as cleared (1 star).
- Belts fed only from one side draw as a quarter curve (`beltCurve`), and items follow the arc.
