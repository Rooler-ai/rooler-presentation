# Rebuild plan: Hiring (deck/slides/hiring.tsx)

Today: 8 slides (`hiring` bento, `s13-pipeline`, `s14-card`, `s15-apply`, `s16-consents`, `s18-checks`,
`s19-schedule`, `s20-onboarding`). They're training slides with a ring on every part. Replace them with **one scene**
built on the `dispatch-blocks.tsx` pattern: one browser window, a left column with eyebrow, title and steps, a cursor,
and loops that play by themselves.

## 1. Selling points (carrier-owner language)
1. Every lead lands in one pipeline. Nobody keeps a spreadsheet of who called back.
2. The driver applies, signs and uploads from their phone. No app to install, no login, no paper.
3. The AI calls the lead, and the checks run without anyone touching them. The recruiter only sees "Your move".
4. Orientation and road test are already on the schedule, so the driver is ready for a first load sooner.

## 2. Proposed slide: `s13-hiring`, "Hiring that runs itself" (4 beats)
New file `deck/slides/hiring-scene.tsx`, a custom `Scene` copied from `dispatch-blocks.tsx`. Reuse `.score-head`,
`.steps`, `.bk-stack`, `.bk-any`, `DeckCursor`, `Browser` (W=1164, H=790, K=1164/1600) and a `Marks` eyebrow
"Hiring" with colour `var(--hr)`. HIRING becomes `[HIRING_SCENE]`.
Coordinates are page px (1600×1000; the captures are 3200×2000 @2×). The whole page fits the window, so no crop is needed.

**Left column steps** (the current beat's row has `.on`):
- `Every lead, one pipeline`
- `The AI calls, the driver applies`
- `Checks run by themselves`
- `Orientation and road test, booked`

**Images**
- `/screens/page-candidates-kanban.png` (beats 0–1)
- `/screens/page-apply.png` (beat 0, a phone floating by the window; 780×1688, use the `FigmaPhone` from `@/deck/ui/figma-phone`, width ≈ 240)
- `/screens/page-candidate.png` (beat 2)
- `/screens/page-hiring-schedule.png` (beat 3)
Register each one with `img()`/`P()` so it's preloaded.

### Beat 0: Every lead, one pipeline (static, with floating badges)
- The kanban in the window. The phone with `page-apply.png` overlaps the window's bottom-left corner (like the phone on slide 7).
- 3 floating tilting badges (`.bk-any`, same animation as beat 0 of slide 5), placed around the window: `Job boards`, `Your apply link`,
  `Referrals`. Text only, no brand logos (see Gaps).
- No cursor, no rings.
- Notes: "Hiring. Every lead, from every job board and from your own apply link, lands in one pipeline. The driver applies
  on the phone in about a minute. No app, no login."

### Beat 1: The AI calls, the driver applies (self-playing loop, ~6 s cycle)
- The phone goes away. A **mock card** (HTML in the app's card style: white, 1px border, 12px radius, Geist 13–14px, labels
  `--text-3`) is drawn over the first Lead card (Caleb Gomez, page box x 20, y 344, w 296, h 320). The loop runs 4 instant states, ~1.5 s each:
  1. Header `Marcus Reed` / `Dallas, Texas`, chip `just now`; rows `CDL: CDL-A · 6 yrs`, `AI call: Calling…`;
     `0 of 9 steps`. Count chips change at the same time: Lead `7`→`8` (chip at page ≈ 296, 318) and KPI `In the pipeline` `15`→`16`
     (number at page ≈ 26, 172).
  2. `AI call: Qualified · 3 min` + grey line `Spoke with Marcus. Class A CDL, 6 years, wants company driver.`
  3. `2 of 9 steps`, progress bar ≈ 22% blue, and a grey line `Consents and application signed on the phone`.
  4. The card leaves the Lead slot (Caleb shows again, Lead count goes back to `7`). It now covers the first Applicant card
     (page box x 338, y 344, w 296), and Applicant goes `2`→`3`. Hold, then reset to state 1.
- No cursor: the point is that nobody clicks. No zoom.
- Notes: "Nobody types the lead in. The AI calls the driver within minutes, writes down what they said, and sends the consents
  and the DOT application to the phone. The card moves forward by itself."

### Beat 2: Checks run by themselves (cursor click, then a loop)
- On entry: the cursor travels to Trevor Morales's card in the Offer column (page ≈ 1032, 362), hover → press → instant switch to
  `page-candidate.png` (the `TRAVEL`/press timing from `cursor-scene.tsx`).
- Then a loop (~4.5 s): mock overlays on two step rows, each the same size as the real pill and subtitle, flipping instantly:
  - Row 5 "Insurance notification": the circle `5` (page ≈ 46, 455) becomes a blue check, the subtitle (page ≈ 77, 466) changes
    from `Started · Nov 24, 2026` to `Completed automatically · Nov 26, 2026`, and the pill (page ≈ 1064–1126, 446–466) changes from `Pending` to green `Done`.
  - 1.5 s later, row 6 "Contract and forms": the circle `6` (≈ 46, 521) becomes a check, the subtitle (≈ 77, 531) changes from `Waiting on the driver` to
    `Signed by the driver · Nov 26, 2026`, and the pill (≈ 1044–1126, 510–531) changes from `In progress` to `Done`.
  - Hold 1.5 s, then go back to the real state and repeat.
- No rings. One optional camera zoom (`bk-cam` style) on the right "AI call" card (page x 1190, y 420, w 420)
  as the last step of each cycle. Use it only if the loop reads too flat.
- Notes: "Open any candidate: MVR, PSP, Clearinghouse and CDL checks tick off by themselves, with the AI call's summary and
  recording right here. Your recruiter only works on what's waiting on them."

### Beat 3: Orientation and road test, booked (instant switch)
- An instant switch to `page-hiring-schedule.png`, cropped to the top band (page y 0–360; letterbox it, or use a `crop`
  `{x:0,y:0,w:1600}` with the window height cut down to ≈ 300 page px × K). The capture is empty below y 360.
- The cursor rests near the first event (page ≈ 300, 190). No click.
- Notes: "Orientation and road test go on one schedule, with the yard, the instructor and the time, and from there the driver
  goes straight to dispatch. That's Marcus. Next you'll see him as a driver."

## 3. Deleted / merged
- Delete: `hiring` (bento), `s14-card`, `s15-apply`, `s16-consents`, `s18-checks`, `s19-schedule`,
  `s20-onboarding`. Their content is folded into the steps above.
- `s13-pipeline` is replaced by the new `s13-hiring` scene. hiring.tsx goes from 8 slides to 1, and the deck from 40 slides to 33.
- Onboarding (`page-boarding.png`, `page-onboarding-detail.png`) is dropped: both captures show test data ("test task").
- Update `docs/script.md` §13–20 to the single slide and its four lines.

## 4. Gaps (all solvable with mocks; no new capture needed)
- **Job-board names:** the captures show `Source: —`, so there's no proof of which boards are integrated. Keep the badges generic
  unless the owner confirms the names (e.g. Indeed, CDLlife). Then add their logos to `public/tools/`.
- **Wording for automatic completion:** the app's real strings in the capture are only `Completed by hand · <date>`. Check
  the app's onboarding-step component for the automatic variant ("Completed automatically" is a guess) before shipping.
- Optional, nice to have: a capture of a candidate whose AI call is in progress, to replace mock state 1. The mock is fine without it.
- The consent and application phone screens are still not captured. They're no longer needed: the line on the card covers them.
