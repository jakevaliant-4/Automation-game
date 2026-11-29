# Anti-slop check: keep Throughput from looking AI-generated

"AI slop" is the look a UI gets when nobody chose anything: the statistically average answer from
AI tools and template kits. Players have learned to spot it, and once they do, the game feels cheap.
This checklist is how we keep every screen looking designed for *this* game: a factory you build on a
phone.

Run the automated part with `node tools/slop.js` (static scan of CSS, JS and HTML plus a live scan of
every screen). Then do the manual part: look at the `tools/shoot.js` screenshots against §2. Before
publishing a visual change, a reviewer with no context (a fresh agent with the prompt in §4) should
score the screens 0–2 out of 10, with no high-severity tells left.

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
- ● Not one radius on everything. Radius follows hierarchy: 4 for small parts, 8 for cells and chips,
  12 for panels; pills only for things that are genuinely round (toggles, progress bars). No radius
  ≥ 24px except circles. (scanner: warn)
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
- Chakra Petch for display: squared, machined letterforms that fit stamped part plates.
- Safety amber as the only accent, used for selection, primary actions and goal progress.
- Items drawn with shape = category, so colour is never the only signal.
- Conveyor chevrons, hazard stripes on the hub, rocks and ore drawn in the canvas.

## 4. Fresh-reviewer prompt (blind audit)
Give a new agent no context about what was changed. Ask it to act as a skeptical game UI designer,
read every `ph-*` and several `dt-*` screenshots plus `design/system.css` and `design/ui.js`, then:
1. score 0–10 how strongly it reads as AI-generated or template UI;
2. list every tell with severity, screen, exact evidence and a factory-specific fix;
3. list what feels genuinely designed.
Fix every high and medium tell, re-shoot, and run a new reviewer (never the same one) until the score
is ≤ 2 with no high-severity tells.
