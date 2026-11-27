# Rebuild plan — Fleet, Accounting, Close

Current state (deck numbering as of now, 40 slides): 30 `fleet` bento · 31 `s34-trucks` ·
32 `s35-truck` · 33 `s36-pti` · 34 `s37-ai-review` · 35 `s38-issues` · 36 `s39-shops` ·
37 `s40-inventory` · 38 `s41-one-system` (chips) · 39 `tools` (orbit, text labels) · 40 `s42-close`.
Fleet today is 8 slides of crops and spotlight rings, which is training, not selling.

Pattern for every new slide = `dispatch-blocks.tsx` (slide 5): one `Browser` 1164×790 at the right,
`.score-head` on the left (eyebrow, display title, `.steps` with the current beat `.on`), DeckCursor,
instant swaps, camera zoom (`bk-cam` transform) as the only extra motion. Coordinates below are
**page px of a 1600-wide capture** (the PNGs are 3200×2000 @2×), same as `SHOTS`/`BTN` in slide 5.
No `ring`s anywhere.

---

## 1. Fleet — 1 slide (replaces 8)

**Selling points**
- Every truck from your ELD on one map, so nobody has to log into another portal.
- The pre-trip comes in with photos, and the AI catches the bad tire the driver marked as fine.
- A failed check opens the repair by itself, with shops near the truck ready to call.
- Each truck's paperwork tracks itself: what's missing and what's overdue is on its page before DOT finds it.

**Slide `s34-fleet` (`deck/slides/fleet.tsx`, new `Scene` modelled on dispatch-blocks), 3 beats**
- Eyebrow: `Fleet` (`var(--fleet)`). Title: **Trucks that look after themselves** (31 chars).
- Steps (left column):
  1. `Every truck, live from your ELD`
  2. `A bad pre-trip fixes itself`. While on beat 1, a sub-list like `.bk-rules` shows the loop's stage:
     `Photo checked` · `Issue opened` · `Shop picked`
  3. `Paperwork that chases itself`

| Beat | Image | What happens |
|---|---|---|
| 0 | `/screens/page-fleet-map.png` | Static map. 3 floating tilting badges (`.bk-any` style, same drift animation as slide 5), placed around the window: **Samsara** logo (`/tools/samsara.svg`) "ELD connected", **Motive** logo (`/tools/motive.svg`) "ELD connected", plain dot badge "165 trucks · 7 in the shop". Cursor rests on the map at (1000, 560). |
| 1 | loop of `/screens/page-pti-detail.png` → `/screens/page-issue.png` | Self-playing loop, period ≈ 7.5 s, runs until next beat (see below). |
| 2 | `/screens/page-truck.png` | Instant swap. Cursor travels to the Compliance card's "Annual inspection · Missing" row (≈ 1140, 620), hover only. After 900 ms the camera zooms on the Compliance card `{ x: 805, y: 340, w: 390 }`. One mocked toast (slide 5 `bk-toast` style, info icon, not red): "GL2578 — annual inspection missing. Reminder sent to the fleet manager." |

Beat 1 loop (timers like slide 5, `TRAVEL = 650`):
1. t=0 — show `page-pti-detail`, camera at rest. Cursor starts at (900, 700).
2. t=400 — camera zooms on the AI Review card `{ x: 1170, y: 245, w: 400 }` (the tire-damage finding,
   "Vehicle defect · High"). Sub-step `Photo checked` lights.
3. t=2200 — zoom out; cursor travels to **Open Issue** (1478, 485), hover → press (`bk-press` box
   `{ x: 1430, y: 472, w: 96, h: 28 }`).
4. t=3100 — instant swap to `page-issue`. Sub-step `Issue opened` lights. Cursor travels to the map's
   repair pins (440, 290), hover.
5. t=4400 — cursor travels to the first shop card "Carlos' Flat Fixed · 0.8 mi" (978, 400), press;
   mocked overlay on that card (app style green pill, like the capture's "Selected"): `Selected`.
   Sub-step `Shop picked` lights.
6. t=6200 — camera zooms on the shop column `{ x: 780, y: 60, w: 620 }` for 1.2 s, then restart.
- Note: the PTI is truck GL4761 and the issue page is GL1989 — the window never shows both truck
  numbers at once at readable size; acceptable, but mention in notes if a recapture aligns them.

**Speaker notes**
- 0: "Fleet. Every truck from your ELD on one map, Samsara or Motive, moving or parked. Nobody logs into another portal."
- 1: "The driver does the pre-trip in the app with photos. The AI checks every photo and catches the tire the driver marked as fine. One click opens the issue, and it already has the repair shops near the truck, with distance and phone. (Loops on its own.)"
- 2: "And every truck keeps its own paperwork: annual inspection, cab card, roadside repairs. What's missing shows up here, and Rooler reminds you before DOT does. (The reminder toast is a mock.)"

**Delete:** `fleet` bento, `s34-trucks`, `s35-truck`, `s36-pti`, `s37-ai-review`, `s38-issues`,
`s39-shops`, `s40-inventory` (inventory isn't a selling point for an owner; drop it). The `bento`, `screen`,
`split` imports leave fleet.tsx. `P("trucks")` and `P("inventory")` stop being preloaded.
Not repeated here: fuel routing and "no pre-trip → blocked" (slide 5).

---

## 2. Accounting — 1 slide (new, after fuel routing, slide 7 → new slide 8)

The money follows the load, so it sits at the end of Dispatch, before Hiring. Section `dispatch`,
eyebrow `Accounting` (`var(--green)` or the closest token).

**Selling points**
- Delivered loads turn into invoices without typing them again.
- Driver settlements build themselves from the same loads, with fuel and deductions.
- The books go to QuickBooks and to your factoring company, with no spreadsheets in the middle.

**Captures: none exist.** `public/screens/` has no invoice, bill, settlement or balance page
(`grep accounting` in deck/slides finds only the mosaic and connect labels). The app has the module
(help center `accounting/`: invoices, bills, settlements, balances, reconciliation).

**Slide `s12-money`, 2 beats (build only once the captures exist)**
- Title: **Delivered today, paid this week** (31 chars).
- Steps: `Invoice from the load` · `Driver pay, settled`.
- Beat 0: `/screens/page-invoices.png`. Cursor travels to the newest invoice row and clicks it. Instant swap to
  `/screens/page-invoice.png` (rate con + BOL attached). Floating badges: QuickBooks
  (`/tools/quickbooks.svg`) "Synced", plain badge "Sent to factoring".
- Beat 1: `/screens/page-settlements.png`. A self-playing loop: cursor hovers driver rows one by one
  (3 rows, 2 s each). The camera zooms on that row's gross, fuel, deductions and net.
- Notes 0: "The load is delivered and the invoice is already there, with the rate con and the BOL. It goes to QuickBooks and your factoring company. Nobody types it again."
- Notes 1: "Driver pay is settled from the same loads: miles, fuel, deductions. No Friday spreadsheet."

**Fallback if captures aren't ready for the talk:** no new slide. Say the accounting line on `tools`
beat 0 (QuickBooks sits in the orbit). Don't mock the invoice screens.

---

## 3. Close — 2 slides (from 3)

**Selling points**
- One record for the load, truck and driver, typed once and seen by everyone.
- Rooler replaces the dozen tools you pay for today.
- We set it up with your own trucks, drivers and loads.

**Delete `s41-one-system`.** Its three chains are now shown live: HR/Safety block on slide 5,
pre-trip → issue → shop on the Fleet slide, safety event → score on `s23-score`. The deck also opens with
`s03-one-system` (connect), so a second "One system" chip slide repeats it.

**Slide `tools` (keep, near the end), 1 beat. Restyle only.**
- Title: **One place for every tool** (keep). Left points stay, with the third one sharper:
  `Nothing falls between` / "No pre-trip holds the load; a bad tire opens the repair."
- Orbit: replace the text `.tool` circles with logos (`<img>` 56 px inside the white circle, no label).
  Already in `/public/tools/`: inner = samsara, motive, telegram, gmail, outlook; outer = datatruck,
  quickmanage-logo.png, fleetio, excel, googlesheets, quickbooks. The user supplies the rest as SVG
  (load board, fuel cards, job boards, payroll, DOT portal). Keep 5 inner / 8 outer.
- Note: "Today you pay for a dozen tools that don't talk to each other: the TMS, the ELD portal, Fleetio, spreadsheets, QuickBooks, Telegram. Rooler puts them on one platform, and your people stop being the glue."

**Slide `s42-close` (keep, last).**
- Pills: add `Accounting` only if its slide exists. Otherwise keep the current list.
- Optional: QR to a demo booking bottom-right (script §42 asks for one). Needs the URL.
- Note unchanged: "Rooler. Let's set it up for your fleet."

**New order of the tail:** `… s33-claim · s34-fleet · tools · s42-close` (Fleet 8→1, close 3→2, deck 40 → 32, or 33 with Accounting).

---

## 4. Gaps (minimal)
1. Accounting captures (via `scripts/capture-pages.mjs`, masked): `page-invoices`, `page-invoice`,
   `page-settlements`. Without them there is no Accounting slide.
2. Orbit SVGs from the user: load board (e.g. DAT), fuel card (WEX/EFS), job board (Indeed),
   payroll, FMCSA/DOT. Logos already present cover 11 of 13.
3. Optional: a recapture of `page-truck` with real KPI numbers. Today it shows `$0 / --`, so beat 2
   zooms on Compliance only, never the KPI row.
4. Optional: the demo-booking URL for the close QR.
