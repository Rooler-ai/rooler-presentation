"use client";
/**
 * HR — one scene on the dispatch-blocks pattern: one window, steps on the left,
 * the cursor walking real captures, the camera easing in on what matters.
 *   0 the driver page: the cursor flips through Events → HR → Trips → Main, on a loop
 *     (scripts/capture-tabs.mjs → tab-driver-*.png; positions in tab-cursor.json)
 *   1 the score (the old s23-score): click the pill, then flip Safety ↔ Behavior on a loop
 *     (scripts/capture-driver.mjs → driver-closed / driver-safety / driver-behavior)
 *   2 Document requests · 3 Contracts → Requests (sent from the driver app) · 4 Feedback ·
 *   5 Leave requests (scripts/capture-pages.mjs page-hr-*).
 * Events, weekly earnings and the four HR lists carry mock DATA (scripts/fixups.mjs, "HR
 * slide"); every screen is the app's own. Names are masked.
 */
import { useEffect, useState } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { DeckCursor, type CursorState } from "@/deck/ui/cursor";
import { Browser, Marks, P, S } from "./kit";
import TABS from "@/public/screens/tab-cursor.json";
import SCORE from "@/public/screens/driver-cursor.json";

type Pt = { x: number; y: number };
type Cam = { x: number; y: number; w: number };

const W = 1164;
const H = 790;
const K = W / 1600; // page px → window px
const TRAVEL = 650;
const FULL: Cam = { x: 0, y: 0, w: 1600 };

const at = TABS as Record<string, Pt>;
const tab = (t: string): Pt => ({ x: at[`driver-${t}`]!.x + 12, y: at[`driver-${t}`]!.y + 6 });

const IMG = {
  main: S("tab-driver-main"), events: S("tab-driver-events"), hr: S("tab-driver-hr"), trips: S("tab-driver-trips"),
  closed: S("driver-closed"), safety: S("driver-safety"), behavior: S("driver-behavior"),
  docs: P("hr-document-requests"), contracts: P("hr-contracts"), requests: P("hr-contract-requests"),
  feedback: P("hr-feedback"), leave: P("hr-leave-request"),
};
type Img = keyof typeof IMG;

const STEPS = [
  "Everything about the driver, stored",
  "Safety and behavior score",
  "Document requests",
  "Contracts — requested from the driver app",
  "Feedback from drivers",
  "Leave requests — every leave tracked",
];

// beat 0: the driver page's tabs, in the order the cursor visits them; after each click the
// camera eases in on the tab's content, and back out before the next one
const PAGE: Cam = { x: 0, y: 130, w: 1180 }; // the content column, its table's last column whole
// `rest`: where the cursor drifts once the camera is in — an empty spot, nothing under the arrow
const DRIVER_LOOP: { img: Img; to: Pt; cam: Cam; rest: Pt }[] = [
  { img: "events", to: tab("events"), cam: PAGE, rest: { x: 520, y: 440 } },
  { img: "hr", to: tab("hr"), cam: PAGE, rest: { x: 1024, y: 632 } },
  { img: "trips", to: tab("trips"), cam: { x: 0, y: 130, w: 1118 }, rest: { x: 880, y: 280 } },
  { img: "main", to: tab("main"), cam: PAGE, rest: { x: 560, y: 448 } },
];
const DRIVER_STEP = 4600;

// beat 1: the score card (page px of driver-*.png)
const PILL = { x: SCORE.pill.x - 30, y: SCORE.pill.y + 4 };
const BEHAVIOR_TAB = { x: SCORE.tab.x, y: SCORE.tab.y + 2 };
const SAFETY_TAB = { x: 1016, y: 93 };
const SCORE_CAM: Cam = { x: 420, y: 0, w: 1060 };

// beats 2–5: the HR lists — where the cursor rests and where the camera eases in
const LISTS: Record<number, { img: Img; to: Pt; cam: Cam }> = {
  2: { img: "docs", to: { x: 486, y: 306 }, cam: { x: 0, y: 0, w: 1150 } },
  4: { img: "feedback", to: { x: 1060, y: 392 }, cam: { x: 0, y: 0, w: 1236 } },
  5: { img: "leave", to: { x: 1056, y: 168 }, cam: { x: 0, y: 0, w: 1200 } },
};
const REQUESTS_TAB = { x: 482, y: 75 };
const ASKED = { x: 1042, y: 292 }; // just right of Pending, on the new terms the driver sent from the app
const REQUESTS_CAM: Cam = { x: 0, y: 0, w: 1500 }; // through Decline / Approve and the Pending filter

function Scene({ beat }: { beat: number }) {
  const [img, setImg] = useState<Img>("main");
  const [cam, setCam] = useState<Cam>(FULL);
  const [to, setTo] = useState<Pt>({ x: 900, y: 600 });
  const [cursor, setCursor] = useState<CursorState>("move");

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    const loops: ReturnType<typeof setInterval>[] = [];
    /** travel → hover → press → the new state */
    const click = (t0: number, p: Pt, next?: Img) => {
      after(t0, () => { setCursor("move"); setTo(p); });
      after(t0 + TRAVEL, () => setCursor("hover"));
      after(t0 + TRAVEL + 180, () => setCursor("press"));
      after(t0 + TRAVEL + 380, () => { setCursor("hover"); if (next) setImg(next); });
    };
    const hover = (t0: number, p: Pt) => {
      after(t0, () => { setCursor("move"); setTo(p); });
      after(t0 + TRAVEL, () => setCursor("hover"));
    };

    setCursor("move");
    if (beat === 0) {
      setImg("main"); setCam(FULL); setTo({ x: 700, y: 520 });
      let i = 0;
      const run = () => {
        const s = DRIVER_LOOP[i % DRIVER_LOOP.length]!; i++;
        setCam(FULL);
        click(400, s.to, s.img);
        // the camera eases in; the cursor drifts onto the content, so it never sits on the frame edge
        after(400 + TRAVEL + 800, () => { setCam(s.cam); setCursor("move"); setTo(s.rest); });
      };
      after(300, run);
      after(300, () => loops.push(setInterval(run, DRIVER_STEP)));
    } else if (beat === 1) {
      setImg("closed"); setCam(FULL); setTo({ x: 820, y: 420 });
      click(250, PILL, "safety");
      after(250 + TRAVEL + 700, () => setCam(SCORE_CAM));
      let b = false;
      const run = () => { b = !b; click(0, b ? BEHAVIOR_TAB : SAFETY_TAB, b ? "behavior" : "safety"); };
      after(2600, run);
      after(2600, () => loops.push(setInterval(run, 3200)));
    } else if (beat === 3) {
      setImg("contracts"); setCam(FULL); setTo({ x: 820, y: 520 });
      click(250, REQUESTS_TAB, "requests");
      after(250 + TRAVEL + 700, () => setCam(REQUESTS_CAM));
      hover(250 + TRAVEL + 1500, ASKED);
    } else {
      const l = LISTS[beat] ?? LISTS[2]!;
      setImg(l.img); setCam(FULL); setTo({ x: 820, y: 620 });
      hover(250, l.to);
      after(250 + TRAVEL + 450, () => setCam(l.cam));
    }
    return () => { timers.forEach(clearTimeout); loops.forEach(clearInterval); };
  }, [beat]);

  const z = 1600 / cam.w;
  const view = { transform: `translate(${-cam.x * K * z}px, ${-cam.y * K * z}px) scale(${z})` };
  // the cursor keeps its own size: placed in window px through the camera
  const cx = (to.x - cam.x) * K * z;
  const cy = (to.y - cam.y) * K * z;

  return (
    <section className="slide on">
      <Marks />
      <div className="score-head">
        <div className="eyebrow"><i className="dash" style={{ background: "var(--hr)" }} />HR</div>
        <h2 className="display">Every driver, everything HR</h2>
        <div className="steps">
          {STEPS.map((s, i) => <div key={s} className={i === beat ? "on" : ""}>{s}</div>)}
        </div>
      </div>
      <div className="score-window">
        <Browser width={W} height={H}>
          <div className="view">
            <div style={{ position: "absolute", inset: 0, transformOrigin: "0 0", transition: "transform .7s cubic-bezier(.22,1,.36,1)", ...view }}>
              {(Object.keys(IMG) as Img[]).map((k) => (
                <img key={k} src={IMG[k]} alt="" style={{ display: k === img ? "block" : "none" }} />
              ))}
            </div>
            <DeckCursor x={cx} y={cy} state={cursor} moveMs={TRAVEL} />
          </div>
        </Browser>
      </div>
    </section>
  );
}

export const DRIVERS: SlideDef[] = [{
  id: "hr-drivers", section: "hiring", title: "Every driver, everything HR", beats: STEPS.length,
  notes: [
    "Everything about a driver is stored on one page — pay, truck, contract, every safety event, every document and his whole HR history.",
    "Every driver carries a safety score and a behavior score, built from your own records, and you can see exactly what pulls each one down.",
    "Ask a candidate for a CDL or a medical card once, and Rooler chases it by text, email or Telegram and shows you what is still waiting.",
    "Drivers ask to extend, end or change their contract right from the driver app — you approve or decline it here in one click.",
    "Drivers rate dispatch, safety and accounting from the app, so you hear about problems before they quit.",
    "Every leave is tracked — who's off, when they're back and what happens to the truck — so dispatch never plans a load on a driver who's away.",
  ],
  render: ({ beat }) => <Scene beat={beat} />,
}];
