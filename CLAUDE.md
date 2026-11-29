# Throughput: start here

Throughput is a mobile-first factory puzzle game in plain browser JavaScript (no build step, no
framework). The player digs ore by hand, builds drills, smelters, assemblers and belts, and ships
parts to a hub. It is published as a claude.ai artifact and played mostly on a phone.

You will arrive with no memory of earlier sessions. This file, the design skill and the tests are
that memory. Read this file, then `.claude/skills/throughput-design/SKILL.md` before touching
anything the player sees, then `design/ANTI-SLOP.md` before any visual change.

## Files
| File | What it is |
|---|---|
| `index.html` | Shell: HUD, stage (canvas + floating buttons), dock. Loads fonts, `design/ui.js`, `game.js`. |
| `game.js` | All game logic and every screen, one IIFE (~2000 lines). Sections are marked `// ---------- name ----------`; search for them. |
| `design/system.css` | Design tokens (`:root`) and every component style. The only place colours, sizes, radii and motion live. |
| `design/ui.js` | `window.UI`: glyph icons, sheet, modal, popover, toast, item picker, segmented control, stars, sound (WebAudio), haptics. |
| `design/ANTI-SLOP.md` | The anti-AI-look checklist and the blind-review loop. |
| `.claude/skills/throughput-design/SKILL.md` | Design system: principles, components, gestures, economy, rates, campaign rules. |
| `tools/test.js` | Regression suite (headless Chromium through the `window.__T` hook). `node tools/test.js` |
| `tools/shoot.js` | Screenshots of every screen at phone + desktop size, plus layout lint. `node tools/shoot.js <outDir> [filter]` |
| `tools/slop.js` | Anti-slop scanner (fonts, caps labels, separators, glyphs, easing, glass, contrast...). `node tools/slop.js` |
| `design/ANTI-SLOP.md` §4 | What six blind reviews flagged and how it was fixed: read before designing anything new. |

## game.js map (search the section headers)
- **items, recipes, buildings, rates**: `ITEMS`, `SMELT`, `RECIPES` (inputs + seconds), `PACKS`, `ORE` (tile type → ore item), `BCOST` (what each building costs from the stockpile), `KEYS`, `NEW_PIECE` (briefing "New" card text), `MINER_TIME`, `HAND_T`, `UPG`.
- **long haul**: `LH` map size, `RESEARCH` tree, `MILESTONES`, plots (`owns`, `buyable`, `plotCost`).
- **campaign**: themes, `WORLD_DEF` (one entry per world: size, theme, tools, recipes, tech strip, map node positions `pts`, map colours `blobs`), `outpost()` builder, `LEVELS` (every outpost: name, briefing line, map, goals, "new piece"), `parFor()` (time/parts par from a clean build), `WORLDS` (derived ranges), records (`loadCamp`, `starsFor`, `REC_V`).
- **palette**: `PAL` reads CSS tokens for the canvas.
- **item categories + icons**: `CATS`, `drawItem` (canvas item art: shape = category), `ICON` (data URLs), `toolIcon`.
- **rng / maps**: seeded `rng`, `grow` ore patches, `genShiftMap`, `genLHMap`, `genLevelMap` (also rotates maps for landscape).
- **state**: `baseState`, `newShift`, `newLongHaul`, `newLevel`, save/load of buildings (`saveBuildings`, `loadBuildings`; splitter side rules are `null` Any, `'off'`, an item id, or `{m:'only'|'not',i:[ids]}`, read through `sideRule`/`validSide`), `lhSave/lhLoad`, `makeBuilding`, `canPlace`.
- **undo history**: one entry per gesture (`beginOp`/`record`/`endOp`/`undo`), `place`, `remove`, `relink` (tunnel pairing).
- **simulation**: `accept` (what a building takes from which side), `step(dt)` (belts, splitters, tunnels, labs, storage, drills, smelters, assemblers, shift orders), `deliver`, contracts and orders.
- **rendering**: terrain cache, building art (`plate`, `drawBelt` with curves, `drawTunnel`, `drawBuilding`), `render()` (hub, buildings, items, plots, dig ring, selection, move ghost, belt path ghost).
- **UI**: dock (`buildTools`, `fitDock` sizes slots so whole tools fit, `setTool`), HUD goals (`fitGoals`: full, compact, then whole chips + "+N"), context card (`renderTray`, `anchorCtx`, `selStatus`, `detailHTML`, `feedHTML`), pickers (`openRecipePicker`, `openSplitEditor`), book (rates, upgrades, research tree, stock), planner (`planFor`, `planHTML`), goals sheet, HUD (`updateHud`).
- **input**: pointer handling. Drag modes: `aim`, `mine`/`pend` (hand digging), `pan`, `select`, `place`, `path` (belt drawing, committed on release), `del`, `move` (hold 380 ms to lift). `endDrag` resolves each mode.
- **screens**: `showMenu` (+ `runStrip`, the two running lines on the title), `showLevels` (world map), `showBrief`, `levelWin`, `gameOver`, `showPauseMenu`, `showHelp`, `startLongHaul`.
- **account save**: `Cloud` syncs localStorage to the artifact database (`data/users/<id>/save`), merging so progress is never lost.
- **current run**: `serializeRun`/`restoreRun` so a reload drops the player back in.
- **loop**: `frame()`; `window.__T` test hook at the bottom.

## Modes
- **Outposts** (campaign, `S.mode==='camp'`): 32 fixed maps in four worlds (Kessa IV, Vara, Halcyon, Cinder), goals in `LEVELS[i].quota`, no time limit; stars for finishing, beating the time par and the parts par. Worlds are chapters: one map size, one terrain theme and a tech tier each (see the skill §12). Cinder adds titanium (`titanOre` → `titan`), hull plates, thrusters, probes and Orbital Data; these are campaign-only (`CINDER_TECH`).
- **Quick Shift** (`'shift'`): endless orders with timers; three misses ends it.
- **Long Haul** (`'lh'`): 42×42 station, buy land plots, research with labs, milestones and contracts, saved continuously, runs up to 20 min offline.

## Rules the player (the owner) has asked for. Keep them.
- **Resources are the currency.** No money anywhere. Buildings cost items from the stockpile and refund in full when removed. Every outpost starts with nothing: the player holds bare ore to dig by hand.
- **Research and upgrades** are paid in crafted data packs fed into Labs. Each data pack tier uses the previous tier in its recipe.
- **Only top-tier recipes take 3 inputs.** Parts and mid tiers take 1-2.
- **Difficulty never resets** between worlds: machine counts climb steadily (`node tools/test.js pars` prints them).
- **No time limits** on outposts. The clock only decides the time-par star.
- **No power mechanic.** The owner explicitly does not want one.
- **Sounds stay quiet**: machine sounds are texture under UI sounds, rate-limited, on-screen only.
- **Bigger worlds, themed terrain**, each world progressing the tech, not each single outpost.
- Gestures they rely on: pick the assembler recipe first, then place; the selection card sits next to the machine; belts preview while dragging and build on release; dock taps work first time; hold-and-drag moves a building.
- The UI must not look AI-generated. Follow `design/ANTI-SLOP.md`.

## Workflow (do this every time)
1. Read the relevant section of `game.js` before editing. Prefer small, exact edits.
2. `node tools/test.js` must pass. Add a test to `TESTS` in `tools/test.js` for any new mechanic.
3. For anything visible: `node tools/shoot.js <scratch>/shots` and look at the PNGs (phone first). Fix lint lines that aren't `(info)`.
4. For visual changes: `node tools/slop.js` must report 0 fail; then run a blind reviewer as in `design/ANTI-SLOP.md` §4.
5. Commit on the working branch, push, and republish the artifact (below).

## Publishing
The game is the artifact https://claude.ai/artifact/YMpBxNiZAtJp11hpxyjjyi. Publish `index.html` with
`files: {"design/system.css": "design/system.css", "design/ui.js": "design/ui.js", "game.js": "game.js"}` to that `url`.
Its capabilities (`db`, `user`) carry forward when omitted. The cloud save lives in the artifact database
(collection `data/users/<id>`, doc `save`).

## Saves and versions (bump when the format or the goals change)
- `throughput-camp`: outpost records `{v:REC_V,t,c}`. Records with another `v` load as `{restored:true}` (cleared, 1 star). Bump `REC_V` when outpost goals change so old bests don't claim new stars.
- `throughput-run`: current run, `e:3` = stockpile era; older runs resume with an empty stock.
- `throughput-lh`: Long Haul, `v:3`; older saves are ignored (fresh station).
- `throughput-worlds`: which world intro cards were seen. Other keys: `-mute`, `-msfx`, `-rm`, `-planner`, `-best`.

## Adding things
- **An item**: `ITEMS` (name, colour), a category in `CATS`, an interior glyph in `drawItem`, a recipe in `RECIPES` or `SMELT`; a `NEW_PIECE` line if a briefing introduces it. Ores also need `ORE`, an `--ore-*` token and `PAL` key.
- **An outpost**: add to `LEVELS` with `outpost(world,name,briefing,map,designW,designH,goals,newPiece)`. Goals may only use recipes in that world's `WORLD_DEF.recipes`. Then run the tests: they check every outpost has reachable ores (with tunnels), can be bootstrapped by hand (without tunnels), and only uses unlocked recipes. Check the pars table.
- **A world**: a `WORLD_DEF` entry (size, `THEMES` colours, tools, recipes, `tech` strip, `newTools`, `pts` for 8 map nodes, `blobs` map colours, seed) and its 8 `LEVELS`. Bump `REC_V` only if existing outposts changed.
- **A screen element**: use `UI` components and existing classes; extend a component in `system.css` rather than inline styles.
