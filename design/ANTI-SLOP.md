# Anti-slop check: keep Throughput from looking AI-generated

"AI slop" is the look a UI gets when nobody chose anything: the statistically average answer from
AI tools and template kits. Players have learned to spot it, and once they do, the game feels cheap.
This checklist is how we keep every screen looking designed for *this* game: a factory you build on a
phone.

Run the automated part with `node tools/slop.js` (static scan of CSS, JS and HTML plus a live scan of
every screen). Then do the manual part: look at the `tools/shoot.js` screenshots against §2. Before
publishing a visual change, a reviewer with no context (a fresh agent with the prompt in §5) should
score the screens 0–2 out of 10, with no high-severity tells left. Genre conventions players expect (stars,
pause, undo, a tool dock, bottom sheets on phones, a close button) are not tells.

Sources: Anthropic's frontend-design skill and its "Improving frontend design through Skills" article,
the Claude cookbook "Prompting for frontend aesthetics", the open rule sets
airtaxi/frontend-slop-guard, iRehmanAhmad/deslop and SEOKLZ/ui-ux-ai-slop-fixer, plus the published
"AI slop tells" lists (developersdigest, 925studios, mania.design, vibecodekit). They largely agree,
and where they do, the rule is marked ●.

## 1. The idea behind every rule
- **Choose from the subject, not the average.** This is a factory. Its vernacular is plant floors:
  painted steel, safety amber, stencilled signage, hazard stripes, rivets, gauges, conveyor chevrons,
  inspection tags, stamped part numbers. A choice that would fit any app is a default; a choice that
  only fits a factory game is design.
- **Structure is information.** Borders, labels, badges and dividers must say something true about
  the content. Decoration that encodes nothing is the main symptom of slop.
- **Spend boldness in one place per screen.** One memorable element, everything around it quiet.
- **A fix that lands on the next trendy default is still slop.** No reflexive swap to cream + serif,
  neobrutalist offset shadows, grainy gradients or bento grids.

## 2. Checklist

### Typography
- ● No default faces: Inter, Roboto, Arial, Open Sans, Lato, Poppins, Plus Jakarta Sans, Geist,
  Space Grotesk, Fraunces, Instrument Serif, system-ui as the voice. (scanner: fail)
- Two families at most, clearly distinct roles: a display face for names and big numbers, a text face
  for everything else. Weight contrast is strong (500 against 700+), not 400 against 600.
- ● No tracked-out ALL-CAPS eyebrow labels above headings or sections. Labels are sentence case.
  Uppercase is allowed only for the logo and stencilled in-world signage (e.g. the HUB plate).
  (scanner: fail on `text-transform:uppercase` with `letter-spacing ≥ .05em` outside the allowlist)
- ● No gradient text (`background-clip:text`). (scanner: fail)
- No single accented word in a headline (one word in another colour or italic).
- At most 6 distinct font sizes on one screen. (scanner: warn)
- Numbers use tabular figures.

### Colour
- ● No purple, violet or indigo-to-blue gradients; no indigo `#6366f1 #8b5cf6 #7c3aed #a855f7`.
  (scanner: fail)
- ● Every colour has a job you can say in one sentence: amber = selection / primary / goal progress;
  green = met; red = jammed / short; teal = splitter filter; item colours = items. No decorative
  colour.
- No neon glows: no zero-offset coloured `box-shadow` or coloured `text-shadow`.
- No radial halos or blobs behind content. The map is the background.
- Base surfaces are tinted towards the world, not a neutral "#0B0B0B near-black with one acid accent".

### Surfaces, cards, radius, shadow
- ● No glassmorphism: `backdrop-filter` is allowed only on the one overlay that floats over the live
  map (none at the moment). (scanner: warn per use)
- ● No coloured one-sided edge bar on cards, rows or callouts (`border-left` ≥ 2px). (scanner: fail)
- ● Not one radius on everything, and never pillowy. Radius follows size: 2 for lamps and tags, 4 for keys,
  rows and plates, 6 for big tiles; large panels (drawers, dialogs, tickets) get chamfered corners; pills only
  for genuinely round things. No radius ≥ 24px except circles. (scanner: warn)
- ● No identical card grids of icon + title + caption. Lists are rows; a grid only when the items are
  the same kind of object you compare (item cells in a picker).
- ● No cards inside cards. No icon in a rounded tile above every title.
- Shadows only where a surface really floats (sheet, modal, popover); blur under 40px; never both a
  border and a big shadow on the same small element.

### Iconography
- ● No emoji anywhere in the UI. (scanner: fail)
- ● No Unicode stand-ins for icons: ★ ✓ ✔ ✕ → ⚡ ▶ ✨ in UI strings. Use the `UI.icon` glyph set.
  (scanner: fail)
- One glyph set, one stroke weight (2px on a 24 grid), round caps. Items use `drawItem` (shape =
  category).

### Layout and composition
- Screens are tools, not landing pages: no hero + tagline on a functional screen, no centred
  everything, no "big number, small label, row of stats" dashboard template unless the player acts
  on those numbers.
- One primary button per surface. (scanner: fail if two are visible)
- ● No middle-dot meta strings ("Outpost 6 · ★★★"). Put the parts in separate elements with a gap.
  (scanner: fail on " · " in UI strings)
- No numbered 01/02/03 markers unless the content really is a sequence.
- No constant badges: a status that can never change ("Time limit: none" on every briefing) is
  removed, not shown.

### Copy
- ● No hype words: elevate, seamless, supercharge, unleash, empower, revolutionize, streamline,
  effortless, cutting-edge, next-level, game-changer, unlock the power. (scanner: fail)
- ● No "Welcome to…", "Get started", "Learn more", "Let's go!", "Great job!". Buttons name the action
  ("Start", "Retry", "Claim").
- No "Not X. Y." / "X. No Y." rebuttal taglines. No em dashes in UI copy. (scanner: warn)
- No grey subtitle under every title by reflex; a subtitle earns its place with information.
- Errors say what happened and what to do ("6 more Iron Plate"), never apologise.

### Motion
- ● No bounce or elastic easing in UI chrome (`cubic-bezier` with a y control point outside 0–1).
  Canvas game feel (placement pop, hub pulse) may overshoot slightly: that is juice that answers an
  action. (scanner: fail on CSS)
- ● No fade-and-slide-up on every block; one entrance per surface at most. Motion answers an action
  or marks a change.
- No pulsing or pinging dots unless the state needs the player to act now (the "next outpost" ring).
- No `transition: all`. (scanner: warn)
- Reduced motion is respected.

### States and feedback
- Every tap answers within 100 ms (sound, motion or toast).
- Empty states invite the action ("Hold ore to dig"), never a blank panel.
- Focus is visible for keyboard users.

## 3. What Throughput does on purpose (keep these)
- **Type**: Barlow + Barlow Semi Condensed (one superfamily, DIN-like plant signage) and Saira Stencil One for
  painted signage only (logo, HUB, HOLD, stamps, the work-order number). Labels 500–600; names and numbers 700.
- **Colour**: gunmetal with a green-grey cast, warm work-sheet white text, safety yellow for "run the line" and
  selection only, brass for rewards, lamp green for on/met, hazard tape only where the line is stopped or
  something is missing.
- **Objects, not cards**: push buttons with a lip, square hardware keys, rocker switches with lamps, binder tabs,
  folder-tab labels, a torn paper work-order slip, receipts, rubber stamps, a storeroom ledger, a radio readout,
  taped placards, a survey-sheet map, job tickets with a perforated stub, a running line under the logo.
- **Items drawn with shape = category**, so colour is never the only signal.

## 4. Lessons from the blind reviews (what got flagged, and what fixed it)
Four rounds took the score from 6.5 to 3 and below. Things a reviewer catches immediately:
- Inter, a "techy" display face, three families, or every label bold → one superfamily + a stencil, weight discipline.
- Slate-dark + one accent doing eight jobs → give each colour one job; numbers in text colour; stars in brass.
- iOS settings rows (icon, title, grey subtitle, chevron) → keys, rocker banks, ledgers, spec lines.
- An icon in a rounded tile above or beside every title → no tile; let the stamp, slip or machine art lead.
- Two-up KPI tiles → work-order lines and tolerances.
- Label + hairline + rounded rows on every sheet → give each sheet its own form (slip, ledger, receipt, manual).
- Segmented pill with a sliding thumb / underline → binder tabs.
- Circled (i) → a small square `?` key at the header's right edge.
- Left-rule callouts (even thin grey ones) → an inset readout panel or a placard taped across the top.
- Check-square on selected tiles → pressed-in tile with a lamp.
- Dashes meaning four things → dashes only for "not built yet" and perforations.
- Glyphs that look alike (clipboard for three ideas) or read as something else (gear like a sun, arrow like "next").
- Clipped labels and half chips → fit whole slots; compact before clipping. Unfinished layout reads as generated.
- Desktop as a phone column in a black void; touch words on desktop.
- Material motion curves, scale-on-press, staggered fade-ups, pulsing rings → own curves, presses that travel
  down, one physical moment per surface (stamp, print), a stepped beacon.
- Generic toasts ("Welcome back", "Milestone reached") and two-fragment taglines → facts in the crew's voice.
Rounds 5–11 (score held at 3, then a calibrated reviewer answered "would not flag as AI"):
- Every world map one layout re-tinted → each world gets a terrain signature from its rules (ridges, dunes,
  meltwater, lava), masked clear of nodes and labels, with survey grid references.
- One accent with eight jobs, again → yellow = run/commit/hub; white = selection; brass = earned/progress.
- Stroke icons beside chunky sprites → duotone glyphs with plant metaphors; drop icons where the label is enough.
- One signature motif stamped everywhere (paper slips, stamps, tape) reads as a skin. Give each document one
  real home and its own form: brief and result = torn work order, stock = tally sheet on a clipboard, arrival =
  shipping label, shift end = notched time card. Stamps only on results. Tape only in the manual.
- Decorative serial numbers ("Q-00") are the classic fake detail → every code must be real data.
- A radio line in an alert box → name the sender; head office on letterhead, site radio on tape.
- Containers must be consistent on desktop: every drawer full height on the right.
- Reviewers will contradict each other round to round (e.g. "use the slip more" then "the slip is overused").
  Fix what several agree on, and judge with the calibrated prompt below rather than chasing every nitpick.

From the research (Factorio's GUI rework, Mini Motorways, the anti-slop rule sets): keep the steel sober (no
rivets, rust or tape everywhere), one style per widget type everywhere, the primary action always in the same
place, state colours with fixed meanings, contrast checked with a tool, and show the real thing (the machine,
the item) rather than an abstract card about it.

## 5. Fresh-reviewer prompt (blind audit)
Give a new agent no context about what was changed. Ask it to act as a skeptical game UI designer,
read every `ph-*` and several `dt-*` screenshots plus `design/system.css` and `design/ui.js`, then:
1. score 0–10 how strongly it reads as AI-generated or template UI;
2. list every tell with severity, screen, exact evidence and a factory-specific fix;
3. list what feels genuinely designed.
Fix every high and medium tell, re-shoot, and run a new reviewer (never the same one) until the score
is ≤ 2 with no high-severity tells. Use this calibration in the prompt, and ask the yes/no question first:
"Would you, as a fresh reviewer, flag this UI as AI-generated?" Scale: 0 indistinguishable from a shipped
hand-designed indie game; 1–2 clear point of view, a few kit-like spots human games also have; 3–4 a careful
designer would suspect AI in several places; 5+ obviously generated. Tell the reviewer which genre
conventions are not tells (stars, pause, undo, tool dock, bottom sheets, close X, level map with locks, tech
tree, settings toggles, button pairs, tabs, list rows for menus, item grids, a help button).
