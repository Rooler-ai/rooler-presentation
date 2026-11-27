# Safety — rebuild plan

Today: slides 21–29 (`safety` bento + `s26-compliance`, `s27-item`, `s28-sms`, `s29-monthly`,
`s30-inspections`, `s31-violations`, `s32-event`, `s33-claim`): nine slides that put a ring on
every part. They become **two scenes**.
Slide 5 already shows "Safety — no road test: blocked", so don't show a dispatch block again.

## 1. Selling points
- Compliance runs itself: every rule is checked for every driver and truck every 8 hours, and what keeps one off the road sits at the top.
- Every item says which federal rule it is, in plain words, and who owns the fix.
- You know where you stand with FMCSA before they write to you, and which points fall off next.
- Every ELD event lands on the driver's record and moves his score. Coach it or dismiss it.

Both slides use the `cursorScene` layout (left column eyebrow **Safety** `var(--safety)`,
title, steps; right `Browser` 1164 × 790; `DeckCursor`; `zoom` = camera ease after the state
shows, as in `cursor-scene.tsx`). Images are 1600×1000 page px. No rings anywhere.

## 2a. Slide `s26-compliance` "Compliance runs itself" (2 beats)
Title: **Compliance runs itself** (23 chars)
Steps: 1. Every rule, every driver and truck · 2. The rule behind it, in plain words

### Beat 0: the board, alive
- Image `/screens/page-compliance.png`, cursor resting at (800, 600).
- Mocked overlay: three floating, tilting pills around the window, reusing the `.bk-any` style
  and positions from `dispatch-blocks.tsx` beat 0 (no logos, only a coloured dot). Exact text,
  all taken from the capture:
  - "Checked every 8 hours" (x −86, y 150)
  - "541 can't drive · 175 overdue" (x 1010, y 18)
  - "The CFR rule on every item" (x −70, y 610)
- Notes: "Compliance. Rooler checks every rule for every driver, every truck and the company
  itself, every 8 hours and whenever a record changes. It sorts them into what keeps someone off
  the road, what's late, what's coming and what needs a person's decision. Nobody keeps a
  spreadsheet of expiry dates."

### Beat 1: one item
- The cursor goes to the first "Can't drive" card (142, 186) and clicks, and
  `/screens/page-compliance-item.png` shows. Then zoom `{ x: 378, y: 400, w: 560 }` (Details +
  Rules: 49 CFR 391.31 / 391.33 explained).
- Notes: "Open one: no road test certificate in the file. It shows the rule, 49 CFR 391.31, in
  plain words, since when, and who owns the fix. And yes, that's the same rule that blocked
  dispatch a few minutes ago."

## 2b. Slide `s28-fmcsa` "Ahead of FMCSA" (3 beats)
Title: **Ahead of FMCSA** (14 chars)
Steps: 1. Where you stand, category by category · 2. Points falling off, by date · 3. Every ELD
event, on the driver's score

### Beat 0: SMS standing
- Image `/screens/page-sms-outlook.png`. The cursor travels to the HOS Compliance card
  (998, 520) and hovers there, with no click and no zoom (the whole screen is the point).
- Notes: "Where you stand with FMCSA today, estimated from their own data: each category against
  its threshold. Here hours of service is over the line, and Rooler says what FMCSA may do and
  where the measure is heading. The scenario bar shows what more clean inspections would do."

### Beat 1: inspections
- The image becomes `/screens/page-inspection.png` (instant). The cursor goes to the "Points
  coming off in the next 60 days" rail (1392, 560) as a hover, then zoom `{ x: 900, y: 480, w: 700 }`.
- Notes: "Every roadside inspection comes in from FMCSA. The ones that need you are queued (which
  driver it was, not our truck, fix and sign), and the points about to fall off are listed by date."

### Beat 2: a safety event
- The image becomes `/screens/page-events.png`. The cursor clicks the first row (92, 230), and
  `/screens/page-event.png` shows. Then zoom `{ x: 960, y: 440, w: 520 }` ("Costs the driver's
  score now −0.5 / A dismissal gives back 0" + Coached / Dismiss).
- Notes: "Speeding, harsh braking and phone use come straight from the ELD. Each one lands on the
  driver and costs his score, the same score we just saw. Coach it or dismiss it. And claims are
  tracked here too, from first notice to the insurer's payment."

## 3. Deleted or merged
- `safety` (bento): **delete**.
- `s26-compliance` + `s27-item`: **merged** into 2a.
- `s28-sms` + `s30-inspections` + `s32-event`: **merged** into 2b (new id `s28-fmcsa`).
- `s29-monthly`, `s31-violations`: **delete** (detail, not a selling point).
- `s33-claim`: **delete**, one spoken line in 2b beat 2.
- Result: 9 slides become 2. The `screen`, `bento` and `P` imports go. `page-sms-monthly`,
  `page-violations`, `page-claim` and `page-claims` stay unused in `public/`.

## 4. Gaps
- None needed. The three pills in 2a are HTML in the app's style, with numbers taken from the
  capture.
- Coordinates are read off the captures (displayed px × 0.8). Check each one against the running
  deck after the build. Nudge `to` if the cursor tip misses the card or row.
- Not proposed: the SMS "what if" stepper animated. It would need invented percentiles, which
  `standard.md` forbids. That would take a real capture after pressing "+".
