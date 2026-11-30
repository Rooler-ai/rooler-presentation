"use client";
/**
 * HR · Retention & Termination (beta) — one scene on the dispatch-blocks / fleet pattern: one window,
 * steps on the left, instant image swaps, the camera easing in only after the page has shown in full.
 *   0 Retention: the page in full → the top numbers and the high-risk rows' warning signs (a
 *     handwritten clue at the chat sign) → the rows from name to next step, the cursor clicks "Start stay interview"
 *   1 Analytics: the page in full → the AI summary and its four fixes (Read more expanded) → why they left and
 *     hire sources → hires still here by quarter and turnover by dispatcher
 *   2 Termination: the page in full → the review rows (driver, signals, steps taken) → name to next step,
 *     the cursor on "HR decision"
 * Figma qACvR0s9rEd08qvY9jio0m, the copy "R&T (deck)" 8128:105800 of R&T 8126:110145 — names changed to
 * the deck's masked cast in the copy only; Analytics shows its expanded "Read more". Exported at 2×,
 * cropped to the page without the app's sidebar and top bar (1660 px wide):
 * /figma/rt-retention.png (8128:106121), rt-analytics.png (8128:106697), rt-termination.png (8128:107386).
 */
import { useEffect, useState } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { DeckCursor, type CursorState } from "@/deck/ui/cursor";
import { Browser, img, Marks } from "./kit";
import { Hint } from "@/deck/ui/hint";

const W = 1164;
const H = 790;
const PAGE_W = 1660; // the Figma page width, its px are the coordinates below
const K = W / PAGE_W; // page px → window px
const TRAVEL = 650;

type Rect = { x: number; y: number; w: number };
type Pt = { x: number; y: number };

const SHOT = {
  ret: img("/figma/rt-retention.png"),
  ana: img("/figma/rt-analytics.png"),
  term: img("/figma/rt-termination.png"),
};
type Shot = keyof typeof SHOT;

// beat 0 — Retention (page px)
const RET_TOP: Rect = { x: 0, y: 0, w: 920 }; // the numbers + the first two high-risk rows and their warning signs
const RET_ROW: Rect = { x: 0, y: 250, w: 1240 }; // Drivers at risk, name to next step: Ivan Powell's signs, $8,200, "Start stay interview"
const START_STAY: Pt = { x: 1186, y: 444 }; // "Start stay interview" — the fingertip at its end, the label readable
// beat 1 — Analytics
// zoom on the AI summary, then back out to the whole page, then down through it at full width
const ANA_STOPS: { cam: Rect; rest: Pt; at: number }[] = [
  { cam: { x: 0, y: 214, w: 820 }, rest: { x: 700, y: 300 }, at: 2000 }, // the AI summary: "You replaced 38% of the fleet…" and What to do 1–4
  { cam: { x: 0, y: 0, w: 1690 }, rest: { x: 1300, y: 700 }, at: 5600 }, // back out: the whole top of the page
  { cam: { x: 0, y: 900, w: 1690 }, rest: { x: 1300, y: 1500 }, at: 8000 }, // the middle: why they left, by reason and by source
  { cam: { x: 0, y: 1690, w: 1690 }, rest: { x: 1300, y: 2400 }, at: 10600 }, // the bottom: hires still here, turnover by dispatcher
];
const ANA_STEP = 3200; // each stop holds ~2.5 s after the camera lands
// beat 2 — Termination
const TERM_ROW: Rect = { x: 0, y: 280, w: 960 }; // the review rows: driver, signals, behavioral · safety, steps taken
const TERM_WIDE: Rect = { x: 0, y: 220, w: 1240 }; // driver to next step: steps taken, cost, "HR decision"
const HR_DECISION: Pt = { x: 1148, y: 398 }; // the fingertip at the end of "HR decision"

const STEPS = [
  "Who may be about to leave — scored every night",
  "What it costs, and what to fix first",
  "Termination — Rooler opens a review, a person decides",
];

function Scene({ beat }: { beat: number }) {
  const [shot, setShot] = useState<Shot>("ret");
  const [cam, setCam] = useState<Rect | null>(null);
  const [at, setAt] = useState<Pt>({ x: 980, y: 760 });
  const [cursor, setCursor] = useState<CursorState>("move");
  const [hidden, setHidden] = useState(false);
  const [snap, setSnap] = useState(true);
  const [clue, setClue] = useState(false);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, fn: () => void) => { timers.push(setTimeout(fn, ms)); };
    const click = (t0: number, to: Pt, then?: () => void) => {
      after(t0, () => { setCursor("move"); setAt(to); });
      after(t0 + TRAVEL, () => setCursor("hover"));
      after(t0 + TRAVEL + 180, () => setCursor("press"));
      after(t0 + TRAVEL + 380, () => { setCursor("hover"); then?.(); });
    };
    const hover = (t0: number, to: Pt) => {
      after(t0, () => { setCursor("move"); setAt(to); });
      after(t0 + TRAVEL, () => setCursor("hover"));
    };
    // a new beat opens on the page in full, without the camera easing
    setSnap(true); after(80, () => setSnap(false));
    setCam(null); setHidden(false); setClue(false); setCursor("move");

    if (beat === 0) {
      setShot("ret"); setAt({ x: 980, y: 760 });
      after(2000, () => { setHidden(true); setCam(RET_TOP); });
      after(2300, () => setClue(true));
      after(7200, () => { setClue(false); setCam(RET_ROW); setAt({ x: 1000, y: 740 }); });
      after(8100, () => setHidden(false));
      click(8400, START_STAY);
    } else if (beat === 1) {
      setShot("ana"); setAt({ x: 1200, y: 700 });
      // the tab in full, then the camera walks the page: the summary, the breakdowns, the tables
      ANA_STOPS.forEach((s) => {
        const t = s.at;
        after(t, () => setCam(s.cam));
        after(t + 500, () => { setCursor("move"); setAt(s.rest); });
      });
    } else {
      setShot("term"); setAt({ x: 1000, y: 760 });
      after(2000, () => { setHidden(true); setCam(TERM_ROW); });
      after(6200, () => { setCam(TERM_WIDE); setAt({ x: 1000, y: 800 }); });
      after(7000, () => setHidden(false));
      hover(7200, HR_DECISION);
    }
    return () => timers.forEach(clearTimeout);
  }, [beat]);

  const z = cam ? PAGE_W / cam.w : 1;
  const camStyle = cam ? `translate(${-cam.x * K * z}px, ${-cam.y * K * z}px) scale(${z})` : "none";

  return (
    <section className="slide on">
      {beat === 1 && <Hint y={940} size={32} lines={["A driver who quits costs $8–12K to replace", "Know who's at risk before they go"]} />}
      <Marks />
      <div className="score-head">
        <div className="eyebrow">
          <i className="dash" style={{ background: "var(--hr)" }} />HR
          <span className="pill" style={{ height: 28, padding: "0 12px", fontSize: 15, color: "var(--hr)", borderColor: "var(--line-2)" }}>Beta</span>
        </div>
        <h2 className="display">Keep the good ones. Decide the rest with facts.</h2>
        <div className="steps">
          {STEPS.map((s, i) => <div key={s} className={i === beat ? "on" : ""}>{s}</div>)}
        </div>
      </div>
      <div className="score-window">
        <Browser width={W} height={H}>
          <div className="bk-view">
            <div className="bk-cam" style={{ transform: camStyle, ...(snap ? { transition: "none" } : beat === 1 ? { transition: "transform 1.6s cubic-bezier(.45,0,.2,1)" } : {}) }}>
              {(Object.keys(SHOT) as Shot[]).map((k) => (
                <img key={k} src={SHOT[k]} alt="" style={{ position: "absolute", left: 0, top: 0, width: W, maxWidth: "none", opacity: k === shot ? 1 : 0 }} />
              ))}
              <div style={{ position: "absolute", inset: 0, opacity: hidden ? 0 : 1, transition: "opacity .25s" }}>
                <DeckCursor x={at.x * K} y={at.y * K} state={cursor} moveMs={TRAVEL} height={92 / z} />
              </div>
            </div>
          </div>
        </Browser>
      </div>
    </section>
  );
}

export const RETENTION: SlideDef[] = [{
  id: "hr-retention", section: "hiring", title: "Retention & Termination (beta)", beats: STEPS.length,
  notes: [
    "Every night Rooler scores who may be about to leave — from pay, home time, miles and what drivers say in your own chats — so you call them before they quit. This one's in beta.",
    "It puts a price on turnover and tells you which fixes keep the most drivers: pay gaps, home time, unanswered messages.",
    "When a driver keeps causing problems, Rooler opens a review with every record behind it and the steps already taken — and a person always makes the decision.",
  ],
  render: ({ beat }) => <Scene beat={beat} />,
}];
