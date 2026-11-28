# Deck standard

The rules every slide follows. Content comes from `docs/script.md`; the visual
language (canvas, type, tokens, marks, cards) from the Rooler platform deck
(`deck/ref/*.css`) — reference only, never its slides.

## Canvas and type
- 1920×1080, margins 96 px, canvas `--bg #F1F2F4`, white cards/panes, one blue accent.
- Geist 500 for display, `ss01` `cv11`; eyebrow = coloured dash + module name; title 78 px,
  **one line, ≤ 32 characters**; body 20–21 px `--text-2`; mono for meta lines.
- Corner marks, R mark bottom-left, `NN / NN` bottom-right. No progress bar.

## Motion
- Slide and beat changes are **instant**. No fades, no easing between slides.
- The only motion: the cursor travelling to what it clicks (≈ 0.65 s), and Magic UI's
  bento hover (300 ms) — on real mouse hover, and on the card a beat is talking about.

## Visuals
- Every visual is the **real app** on recorded, masked data, captured at 2× and preloaded
  (`scripts/capture-*.mjs` → `public/screens`). No mock-ups, no invented numbers.
- Show what matters: a whole page only when the page is the point; otherwise crop to the
  component (`<Crop region>`). Text on a crop must stay readable on a projector
  (UI scale ≥ 0.8 for screens, ≥ 1 for components).

## Slide types
| Type | Use | Layout |
|---|---|---|
| **Bento** | opens each module | Magic UI Bento Grid: 3 columns, two rows filling 300→984 px, cards span 1–2 columns; real screen panel fading into the card, icon + name + one line at the bottom; beat N lifts card N (hover state), the rest step back |
| **Screen** | a page is the point | title, a window with the page (crop to its meaningful area), 3 points on the right that light up per beat |
| **Component** | one component is the point | split: title + points on the canvas, the component crop on the white pane |
| **Phone** | driver / candidate on the phone | split: title + points, the page in the iPhone frame |
| **Cursor** | an interaction is the point | window + the Figma cursor (Rooler-AI › Animated cursor / Frost): arrow while it travels, hand on arrival, press, then the real next state |
| **Statement** | intro / close | display type, chips or orbit, no screen |

## Handwritten clues
A note in handwriting (Caveat, `--font-hand`) with one hand-drawn arrow, the "also done for you" kind from the reference: it calls out what the system did without a highlight box. The text writes on, then the arrow draws itself toward the thing.
- `<Scribble x y text arrow="curl" arrowAt={{dx, dy}} rotate delay />` from `deck/ui/scribble.tsx` — slide px (1920×1080), placed in empty space next to the target, never over app text.
- The default arrow is **`curl`**: down from the note, one small loop, off to the target (the approved one — slide 5, "Checked for you, every time": `arrowAt={{ dx: 360, dy: 54 }} rotate={14}`). `swoop` and `nudge` exist for tight spots; `flip` mirrors, `rotate` aims it.
- Dark ink (`#1F2937`), ~46 px, a few words, one per beat at most; `delay` ≈ 900 ms so it lands after the action.
- Never the black square pointer or pill badges for this.

## Document scan
"AI is reading this document": a blue line (`#2F80ED`) sweeps top to bottom over a document image (~1.6 s), a soft blurred glow trailing behind it and a light-blue tint over what's been read, fading upward. CSS only (`.dscan` in `deck/ref/kit.css`).
- `<DocScan src width height running passes loop duration delay />` from `deck/ui/doc-scan.tsx` — slide px. `running` starts it (flip it on, or remount, to replay); `passes` (default 1) or `loop`.
- Only on documents (POD, BOL, rate con), never on app screens. The document sits on a white card; the result (checks, a reply) appears once the sweep ends, instantly.
- Documents are clean renders with masked names (`scripts/render-pod.mjs` → `public/figma/pod-4561.png`). First use: slide 7 (Accounting), the Riley beat.

## Where things live
- `deck/slides/kit.tsx` — the slide types (`screen`, `split`, `phone`, `bento`), crops (`views`: region or `strips`, one spotlight `ring` per beat).
- `deck/slides/<section>.tsx` — one config per script slide, ids `sNN-…` match `docs/script.md`.
- `public/cursors/` — cursor SVGs exported from Figma.

## Data
- Names, carrier companies, phones and emails masked (`scripts/mask-fixtures.mjs`).
- A slide whose capture is not real yet keeps the closest real screen and says so in its notes.
