---
name: throughput-design
description: The Throughput design system ("plant floor") — tokens, components, motion, gestures, iconography, copy voice, economy/rates/campaign rules and the screenshot + anti-slop verification loop. Load before changing or adding ANY user-facing part of the game (HUD, dock, menus, sheets, dialogs, pickers, canvas visuals, new buildings/items/levels/worlds).
---

# Throughput design system: "plant floor"

Throughput should feel like running a real factory floor from your phone: painted steel plates,
push buttons that travel when pressed, safety yellow for "run the line", signal lamps for state,
paper work orders and rubber stamps for the moments that matter. It must never look like a
generic app kit or AI output; `design/ANTI-SLOP.md` is the checklist, `tools/slop.js` the scanner.

Files:
- `design/system.css`: tokens (`:root`) and every component. The only place colours, sizes, radii and motion live.
- `design/ui.js`: `window.UI`: glyphs, sheet, modal, popover, toast, item picker, binder tabs (`seg`), stars, sound, haptics.
- `game.js`: game logic + screens composed from `UI`. Canvas colours come from `PAL`, which reads the CSS tokens.
- `tools/shoot.js` (screenshots + layout lint), `tools/slop.js` (anti-slop scan), `tools/test.js` (regression).

## 1. Principles (each is checkable)
1. **Made from the subject.** Every component should answer "what object on a plant floor is this?": a steel plate, a push button, a rocker switch, a lamp, a work-order slip, a stamp, a binder tab, a storeroom ledger, a radio readout, hazard tape. If the honest answer is "a card", redesign it.
2. **Icon → number → word.** No on-screen sentence over ~10 words. Longer explanations go behind a `?` key (`UI.info`) or into the Operator manual.
3. **Thumb owns the bottom.** Building, rotating, undoing and confirming happen in the bottom 40%. The top HUD is for reading, plus run/pause/menu.
4. **One surface at a time.** At most one sheet or one modal (+ toasts). Opening another replaces the current one.
5. **Same job, same component.** Never hand-style a one-off; extend a component in `system.css`.
6. **Colour has one job each** (see §2). Never colour alone: state = glyph/lamp + colour, items = shape + colour.
7. **Spend boldness in one place per screen.** The paper slip on the brief, the stamp on the result, the running line on the title. Everything around it stays quiet steel.
8. **Show the factory.** At rest UI covers ≤ 30% of a phone screen.
9. **Every tap answers** within 100 ms (motion, sound or toast). Mechanical sounds for physical acts; rotate has its own ratchet.
10. **Desktop is not a phone in a void.** Wide screens get the left tool rack, docked side drawers sized to their content, and the brief docked beside the outpost map. Copy says click/scroll for a mouse (`FINE()`), tap/pinch for touch.

## 2. Tokens (`design/system.css :root`)
- **Surfaces** (painted gunmetal, green-grey cast): `--bg-0` void · `--surface-1` HUD/dock/tab backs · `--surface-2` drawers and plates · `--surface-3` keys, rows, cells · `--surface-4` pressed/hover. `--hi` is the 1px top highlight on raised plates. `--float` is the opaque plate over the live map (no glass, ever).
- **Lines**: `--line`, `--line-2`. **Text**: `--text-1` warm work-sheet white, `--text-2` secondary (passes AA on every surface; the scanner checks), `--text-3` disabled only.
- **Colour roles** (one job each):
  - `--accent` safety yellow: run the line / the primary action / the hub / building ghosts / goal progress bars. Nothing else.
  - `--text-1` white outline: the current selection (canvas ring, active tool foot, picked tile, picked tab, selected research).
  - `--brass`: earned rewards and progress already made (stars, record tag, cleared outposts and the travelled route on the map, done research).
  - `--good` lamp green: met, on, available (toggle on, goal met, research available lamp).
  - `--bad` signal red: jammed, short, destructive.
  - `--warn` orange: waiting/needs input.
  - `--info` cyan: research in progress.
  - `--filter` teal: splitter "Only" sides. An "All but" side uses `--bad` with a strike; an "Off" side is a `--bad` gate bar across the edge.
  - `--hazard` stripes: only on physical things that stop or endanger the line (the stopped run key, destructive confirms, the HUB plate). Notices use a lamp or a stamp instead.
  - Item category colours `--cat-*` and item colours in `ITEMS` belong to items, never to chrome.
- **Type** (one superfamily + one stencil):
  - `--font-ui` Barlow (DIN-like signage grotesk) for words. Body 500, labels 600.
  - `--font-display` Barlow Semi Condensed 700 for titles, names and every number readout.
  - `--font-sign` Saira Stencil One only for painted signage: the logo, HUB, HOLD, stamps, the slip's job number.
  - No tracked all-caps except stencil signage. Sentence case everywhere. Scale: 12 / 13 / 15 / 17 / 20 / 24, logo 44 (64 desktop).
- **Space**: 4-based `--s1..--s7`. **Shape**: radius follows size: `--r-xs 2` lamps/tags, `--r-sm 4` keys/rows/plates, `--r-md 6` big tiles; big panels get chamfers (`--cut 10px`, `.cut` or the panel's own clip-path); pills only for genuinely round things.
- **Motion**: own curves, no overshoot: `--ease-out` quick travel + firm stop, `--ease-in` exits, `--ease-snap` toggles. Presses translate down 1–2px (never scale). Durations 80–300 ms.
- **Layers**: map 0 · HUD/dock 10 · tray 20 · sheet 30 · popover/toast 40 · modal 50.

## 3. Layout
```
phone (portrait)                                   desktop (≥1000px)
┌ HUD: [stock] [goal chips…] [2×][▶ run][⋯] ┐      ┌ HUD across the top ───────────────────────┐
│                                            │      │ tool │                        │ docked   │
│               the factory                  │      │ rack │      the factory       │ drawer   │
│      (selection card anchored to machine)  │      │ (keys│                        │ (sized   │
│ [undo key]                     [turn key]  │      │  w/  │ [undo]          [turn] │ to       │
├ dock: [Select] | [tools… whole slots] | [Remove] ┤ │ kbd) │                        │ content) │
└────────────────────────────────────────────┘      └───────────────────────────────────────────┘
```
- The paused state is the run key itself: yellow with hazard tape along its foot. Nothing floats over the map to say "paused".
- Dock slots are sized by `fitDock()` so a whole number fits; a shadow on the right edge says there are more. HUD goal chips go compact (no bar) before they would clip.
- Outpost map on desktop: survey sheet on the left, the brief docked on the right (opened on the next job automatically).

## 4. Components (use these, nothing else)
| Component | API / class | It is a… |
|---|---|---|
| Push button | `.btn .btn--primary/--secondary/--ghost/--danger` | key with a dark bottom lip; travels 2px when pressed. One primary per surface, right-most / full-width at the bottom. |
| Key | `.key` (glyph over label), `.icon-btn` | square hardware key (pause panel, title footer, HUD). |
| Rocker bank | `.switches` + `.switch` | labelled toggles in a row; on = lit green lamp. |
| Drawer | `UI.sheet({title, sub, iconSrc, info, body, foot, size, docked})` | steel drawer, chamfered top; docks right at ≥900px and sizes to content unless `size:'full'`. |
| Plate (dialog) | `UI.modal({title, sub, stamp:{text,tone}, hazard, body, actions})` | chamfered plate, left-aligned; the **stamp** is the header for results; `hazard` tapes the top of destructive questions. No icon tiles. |
| Work-order slip | `.slip` (`__head`, `__no`, `__line` with `<i>` dot leader, `__qty`, `__tol`), `.slip--done` | the paper object: torn top edge, boxed quantities, star tolerances. The brief prints it; the win plate returns it filled in (ticks, actuals, stars) under the ONLINE stamp; Quick Shift ends on a time-card slip; a new world's arrival is a manifest slip. Leaders and boxes belong to paper only. |
| Receipt | `.receipt` + `.receipt__row` | dashed-ruled lines (station report, claim deed). |
| Order lines | `.order` + `.order__line` | steel ledger lines with a big number on the right (pars in the goals sheet, misses/shipped, first order). |
| Paper kinds | `.slip--tally`, `.slip--label`, `.slip--card` | stock is a tally sheet on a clipboard, a world's arrival is a shipping-label manifest, Quick Shift ends on a notched time card. Each document has one home. |
| Section header | `.section-label` | one style everywhere: a strip of masking tape, written on. Item categories in pickers are a quiet word. |
| Binder tabs | `UI.seg` (`.seg__btn`) | chamfered tabs on a rail; the active tab is the lighter one. |
| Dispatch | `dispatch(text)` → `.quote` | names the sender from the line's prefix; site radio prints on teleprinter tape, head office on letterhead (`.quote--letter`). On the goals sheet it shrinks to one `.fine` line. |
| Missing on site | `.oos` + `.lamp--warn` | an amber lamp and one line of copy over the dimmed list (stamps are for results only). |
| Breaker plate | `.switches` | the settings toggles sit on their own inset plate. |
| Spike | `.goal--more` + `.spike` | HUD orders that don't fit: their item icons stacked like slips on a spike. |
| `?` key | `UI.infoBtn` → `.info-dot` | small square key at the header's right edge; opens a popover. |
| Toast | `UI.toast(glyph, text, kind)` | dispatch slip under the HUD, ≤ 5 words, lamp-coloured glyph. |
| Item picker | `UI.itemPicker({...})` | parts bin: folder-tab group labels, tiles; selected = pressed-in tile with a yellow lamp. |
| Lamps | `.lamps` | levels and counts as a row of lamps (upgrade levels, shift misses). |
| Context card | `#trayCtx` (`.ctx`) | a tag clipped beside the selected machine with an arrow; selection actions only. |
| Survey map | `showLevels` + `mapTerrain` | each world's own ground and signature terrain (Kessa rock ridges, Vara dunes round a basin, Halcyon meltwater and floes, Cinder lava flows), hatched deposits by the outposts that need them, hex nodes, brass route, blinking beacon on the next job, labels under nodes. Sideways on desktop. |
| Production tree | `planHTML(item, rate, counts, noTotals)` | indented recipe tree with machine × count; totals only in the planner tab. |
| Research tree | `researchTreeHTML()` | schematic: square plates, dashed outline = not built, orthogonal connectors that never cross labels, green lamp = available. |

## 5. Gestures
- Tap = place (build tool) / select (anything else). Tapping a building with any tool selects it.
- Belt tool: drag draws a ghost path; dragging back shortens it; built on release (one undo step). Other build tools paint; Remove erases.
- Choosing the Assembler opens the recipe picker first; the dock slot shows the recipe.
- Press a directional machine and drag off it to aim its output; dragging the turn key aims too; tapping it rotates (ratchet sound).
- Hold a building still 380 ms to lift it; drag and release to move (keeps settings; one undo step).
- Hold bare ore to dig by hand (0.5 s per ore). The first iron tile wears a stencilled HOLD tag until the player has dug a few.
- Big maps: drag with Select to pan, pinch or scroll to zoom, WASD/arrows on desktop.
- Dock tools activate on pointer-up with a 12px wobble allowance; never smooth-scroll the dock.
- Long-press a dock tool (450 ms) for its explanation. Surfaces ignore clicks for 280 ms after opening.
- Sounds: `UI.sound(name)`: tick, open, confirm, place, remove, bad, deliver, reward, win, fail, dig, lift, drop, path, rotate; machine cues (drill, smelt, craft, stamp, pack, lab) are quiet, on-screen only, rate-limited. Settings → Machine hum turns those and the ambient hum off.

## 6. Iconography
- **UI glyphs** (`UI.icon`): 24-grid, 2.2 stroke, square caps, mitred joins. One per concept: `crate` stock, `nut` parts par, `clock` time, `radio` dispatch, `manual` manual, `book` logbook, `settings` valve wheel, `route` outposts, `timecard` quick shift, `station` long haul, `turn` rotate, `pick` dig, `tag` defaults. No emoji, no Unicode stand-ins (★ ✓ → ▶) in strings.
- **Item icons** (`drawItem`): shape = category (ore chunk, ingot bar, hex part, diamond advanced, sealed canister for data with one notch per tier), fill = item colour, one dark interior detail. New items pick a category, a distinct colour and a distinct interior glyph.
- **Buildings** (canvas): top-down rounded plate, light from the top-left, output nub arrow. Lamps: red = jammed, amber = drill idle.

## 7. Motion recipes
- Drawer: slides up (phone) / in from the right (desktop), `--t-sheet --ease-out`; exit 80% `--ease-in`.
- Plate dialog: 2% rise + fade. A dialog with a stamp lands with a 3px thud after the stamp.
- Stamp: scales from 1.5 to its tilt with `--ease-in` (slam). Stars stamp on one after another.
- Work-order slip prints in (top-to-bottom reveal). Content swaps: a quick opacity step, no slide.
- Map: the next job's ring blinks like a beacon (stepped), nothing scales on hover.
- Canvas: placement pop (0.6 → 1.08 → 1, game feel), removal shrink + fade, invalid shake, hub pulse, belt chevrons.
- Reduced motion (OS or Settings → Less motion): fades only.

## 8. Copy voice
- Labels are nouns ("Drill", "Logbook"); actions are verbs that say what happens ("Run the line", "Start", "Claim", "New shift"). An action keeps its name through the flow.
- Dispatch lines come from people on site, in mixed voices: "Head office:", "Foreman:", "Survey says", "Radio from Vara:". One or two short sentences with a concrete fact (a number, a place, a material). Avoid the "X. Y." two-fragment rhythm on every line.
- Facts over adjectives: "Third miss at 1:42", "Plates stocked +40", "Needs lab". Errors say what is short and by how much ("6 more Iron Plate").
- No hype words, no "Welcome", no "Get started", no exclamation marks, no em dashes, no " · " meta strings.
- Two names only for the books: **Logbook** (research, upgrades, stock, planner) and **Operator manual** (how to play).

## 9. Verification loop (mandatory before publishing UI changes)
1. `node tools/test.js` passes.
2. `node tools/shoot.js <dir>` → look at the phone shots first, then desktop. Fix any non-`(info)` lint line.
3. `node tools/slop.js` → 0 fail.
4. Blind review: a fresh agent with the prompt in `design/ANTI-SLOP.md` §4 scores the screens. Fix high/medium tells and repeat with a new agent until the score is ≤ 2 with no high tells.

## 10. Economy (resources are the currency)
- Buildings cost items from the **stockpile** (`BCOST`); every delivery to the hub adds to it; removing refunds in full. Show costs as `.bundle` chips (item icon + count); `.is-short` (red) when the stockpile can't cover it.
- The HUD stock readout shows the active tool's cost items (red if short), else ore + plate.
- Rewards (orders, contracts, milestones, land) are item bundles, never cash.
- Research and upgrades are paid in **data packs** (Basic, Logic, Optic, Orbital: category `res`) crafted by assemblers and fed into **Labs**. One project at a time (`S.resActive`).
- Outposts score a **parts par** (sum of building costs) and a **time par**; shown as tolerances on the work-order slip.

## 11. Rates and ratios (keep numbers whole)
- Drill 30/min · plate & wire smelter 60/min (= 2 drills) · glass and titanium smelter 30/min (= 1 drill).
- Assemblers: gear, circuit, frame 30/min · battery 20 · lens, motor, optic, hull, thruster 15 · drone 10 · robot, probe 7.5.
- Science chain: Basic = plate + wire · Logic = Basic + circuit · Optic = Logic + lens + motor · Orbital = Optic + hull + thruster.
- 1-2 inputs for parts and mid tiers; only top tiers (drone, robot, probe, Optic Data, Orbital Data) take 3. An assembler takes from its three non-output sides, or from one mixed belt.
- Outpost pars come from `parFor(L)`, never hand-typed. `node tools/test.js pars` prints the table with machine counts; the count must climb across the campaign (small dip allowed at a world's start).
- Machine details show output/min and a feed line per input (`feedHTML`).

## 12. Worlds are chapters (`WORLD_DEF`)
| World | Size | Theme | Adds |
|---|---|---|---|
| Kessa IV | 11×16 (fits the screen) | grey rock | plate→circuit, frame, lens; splitter, tunnel, storage |
| Vara | 13×19 | red desert | motor, battery, optic, Basic/Logic Data; depot |
| Halcyon | 16×24 | frost | drone, robot, Optic Data |
| Cinder | 18×27 | basalt, lava-lit ridges | **titanium ore** (new resource), hull plate, thruster, probe, Orbital Data |
- Worlds after the first use the pan/zoom camera and get a starter iron + copper seam by the hub.
- Goals only use recipes unlocked by that world (tests enforce it). Titanium items are campaign-only (`CINDER_TECH` keeps them out of Quick Shift and Long Haul).
- The map's tech strip shows only the few items that world adds; the first visit shows the arrival manifest (with the site size).
- Records carry `v:REC_V`; bump it only when existing outposts' goals change.
