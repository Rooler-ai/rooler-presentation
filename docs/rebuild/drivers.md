# Drivers — rebuild plan

Today: slides 16–20 (`drivers` bento, `s21-drivers`, `s22-driver`, `s23-score`, `s25-contracts`):
five slides with rings on every row. They become **one cursor scene**, built like `s23-score`
(which the user liked) and `dispatch-blocks` beat 2 (looping tab switch).
Don't repeat the dispatch block. The HR "still on leave" 409 is already on slide 5.

## 1. Selling points
- You see who can't drive today, and why, before a load is lost.
- Each driver on one page: what he earned, what he cost, his truck, contract and fuel card.
- Every driver gets a safety and a behavior score from your own records, and you can see what pulls each one down.
- (Spoken only.) Driver, owner-operator and employee contracts and their renewals live in the same place.

## 2. The slide: `s21-drivers` "Know every driver" (3 beats)
Layout = `ScoreSlide` / `cursor-scene.tsx`: left column eyebrow **Drivers** (`var(--driver)`),
title, steps list, current beat's row `.on`. Right: `Browser` 1164 × 790, capture at
`SCALE = 1164/1600`. No rings, no boxes, no badges. Instant image swaps, and the only motion
is `DeckCursor` (TRAVEL 650 ms).

Title: **Know every driver** (17 chars)

Steps (left column):
1. Who can't drive today, at the top
2. One page per driver: pay, truck, contract
3. A score from your own records

Images (all exist): `/screens/page-drivers.png`, `/screens/driver-closed.png`,
`/screens/driver-safety.png`, `/screens/driver-behavior.png` (3200×2000 = 1600×1000 page px).

Cursor targets (page px, 1600 wide):
| name | x, y | what |
|---|---|---|
| banner | 1494, 94 | "Tell dispatch" on the red "183 drivers can't drive" banner (hover only) |
| row | 114, 614 | "Ivan Powell" in the table |
| pill | 1182, 28 | score pill "88% · Behavior 69" (`driver-cursor.json`) |
| safetyTab | 1016, 90 | "Safety 88" tab in the open card |
| behaviorTab | 1204, 91 | "Behavior 69" tab (`driver-cursor.json`) |

### Beat 0: the list
- Image `page-drivers`. The cursor travels from rest (820, 600) to **banner** and stops in the
  hover state, with no click. The summary cards (190 / 183 / 78 / 44 / avg score 67) do the talking.
- Notes: "Your drivers. The ones who can't drive today are at the top: 183 here, the most common
  reason, and a button that tells dispatch. Overdue and due-soon checks are counted next to it."

### Beat 1: one driver
- The cursor goes to **row**, then hover → press → the image becomes `driver-closed` (the driver page).
  It then moves to rest over the KPI cards (500, 300) as a hover.
- Notes: "Click a driver and it's one page: what he earned, net profit, miles, the truck he's in,
  his contract terms and his fuel card. No second system."

### Beat 2: the score (self-playing loop)
- First the cursor goes to **pill** and clicks, and `driver-safety` shows. After that it loops on
  its own every 3200 ms: it clicks **behaviorTab** and shows `driver-behavior`, then clicks
  **safetyTab** and shows `driver-safety`, and so on. Copy the `route` loop from
  `dispatch-blocks.tsx` beat 2 (setInterval + timers, cleared when the beat changes).
- Notes: "Every driver carries a score built from your records: ELD events and roadside
  inspections for safety. It shows exactly what pulls it down: this speeding event, these three
  inspections. (Tab flips.) The behavior score covers on-time deliveries, pre-trips,
  communication and how easy they are to work with. If nothing new happens, it climbs back.
  Contracts, renewals and requests sit in the same module."

Build note: `cursorScene` has no loop. Either extend `Frame` with
`loop?: { a: Frame; b: Frame; ms: number }` or write this one in `drivers.tsx` as a fork of
`ScoreSlide` (it already holds PAGE = closed/safety/behavior; add `page-drivers` as frame 0).

## 3. Deleted or merged
- `drivers` (bento): **delete**.
- `s21-drivers` (screen + rings): **merged** into beat 0.
- `s22-driver` (screen + rings): **merged** into beat 1.
- `s23-score`: **merged** into beat 2 (keep its targets and images).
- `s25-contracts`: **delete**. It becomes one spoken line in beat 2. `page-contracts.png` stays in
  `public/` unused.
- Result: 5 slides become 1. Remove `bento`, `screen` and `P` imports from `drivers.tsx` if unused.

## 4. Gaps
- None. Every frame uses existing captures.
- Optional: a capture of the Drivers list sorted so that Ivan Powell is row 1, so the click lands
  on the first row. Today he is row 5 (y 614), which works fine.
