"use client";
/**
 * Safety — two slides on real captures (public/screens/page-*.png, recorded
 * from the dev API and masked). The dispatch-blocks pattern: steps on the left,
 * one Browser window, the deck cursor walking a short loop per beat, and the
 * camera easing in only on the text clue / legal reference / deadline.
 */
import { useEffect, useState } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { DeckCursor, type CursorState } from "@/deck/ui/cursor";
import { Hint } from "@/deck/ui/hint";
import { Browser, Marks, P } from "./kit";

const W = 1164;
const K = W / 1600; // page px → window px
const H = Math.round(1000 * K); // a 1600×1000 capture, fit by width
const TRAVEL = 650;

/** One step of a beat's loop. `to` and `zoom` are page px of the 1600-wide capture. */
export type LoopStep = {
  img: string;
  to: { x: number; y: number };
  /** press at `to`, then show `img` (otherwise `img` shows on arrival) */
  click?: boolean;
  /** after arriving, the camera eases in on this region (x, y, shown width) */
  zoom?: { x: number; y: number; w: number };
  hold: number;
};

/** A capture in the Browser window with the cursor walking `steps` in a loop. */
export function CaptureLoop({ steps, height = H }: { steps: LoopStep[]; height?: number }) {
  const [shot, setShot] = useState(steps[0]!.img);
  const [at, setAt] = useState(steps[0]!.to);
  const [cursor, setCursor] = useState<CursorState>("move");
  const [zoom, setZoom] = useState<LoopStep["zoom"]>();

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    let cancelled = false;
    const run = (i: number) => {
      if (cancelled) return;
      const s = steps[i]!;
      if (i === 0) setShot(s.img);
      const prev = steps[(i + steps.length - 1) % steps.length]!.zoom;
      const keep = i > 0 && !!s.zoom && JSON.stringify(prev) === JSON.stringify(s.zoom);
      if (!keep) setZoom(undefined);
      setCursor("move"); setAt(s.to);
      let t = TRAVEL;
      if (s.click) {
        timers.push(
          setTimeout(() => setCursor("hover"), t),
          setTimeout(() => setCursor("press"), t + 180),
          setTimeout(() => { setCursor("hover"); setShot(s.img); }, t + 380),
        );
        t += 380;
      } else {
        timers.push(setTimeout(() => { setCursor("hover"); setShot(s.img); }, t));
      }
      if (s.zoom && !keep) { const z = s.zoom; timers.push(setTimeout(() => setZoom(z), t + 450)); }
      timers.push(setTimeout(() => run((i + 1) % steps.length), t + s.hold));
    };
    setShot(steps[0]!.img); setAt(steps[0]!.to);
    timers.push(setTimeout(() => run(0), 300));
    return () => { cancelled = true; timers.forEach(clearTimeout); };
  }, [steps]);

  const z = zoom ? 1600 / zoom.w : 1;
  const cam = zoom ? `translate(${-zoom.x * K * z}px, ${-zoom.y * K * z}px) scale(${z})` : "none";
  const imgs = [...new Set(steps.map((s) => s.img))];
  return (
    <div className="bk-stack">
      <div className="bk-win">
        <Browser width={W} height={height}>
          <div className="bk-view" style={{ height }}>
            <div className="bk-cam" style={{ transform: cam }}>
              {imgs.map((src) => <img key={src} src={src} alt="" style={{ display: src === shot ? "block" : "none" }} />)}
            </div>
          </div>
        </Browser>
      </div>
      {/* the cursor stays its size; under the camera it follows its point on the page */}
      <div className="bk-cursor">
        <DeckCursor x={zoom ? (at.x - zoom.x) * K * z : at.x * K} y={zoom ? (at.y - zoom.y) * K * z : at.y * K} state={cursor} moveMs={TRAVEL} />
      </div>
    </div>
  );
}

type Beat = { step: string; steps: LoopStep[] };

function Scene({ title, beats, beat }: { title: string; beats: Beat[]; beat: number }) {
  const b = beats[Math.min(beat, beats.length - 1)]!;
  return (
    <section className="slide on">
      {b.step.startsWith("Violations") && <Hint y={880} lines={["See where your violations come from", "A DVIR defect keeps repeating?", "Rooler suggests adding it to the pre-trip"]} />}
      <Marks />
      <div className="score-head">
        <div className="eyebrow"><i className="dash" style={{ background: "var(--safety)" }} />Safety</div>
        <h2 className="display">{title}</h2>
        <div className="steps">
          {beats.map((x, i) => <div key={x.step} className={i === beat ? "on" : ""}>{x.step}</div>)}
        </div>
      </div>
      <CaptureLoop key={beat} steps={b.steps} />
    </section>
  );
}

// ------------------------------------------------------------------ slide 1: the answer on every screen
const COMPLIANCE = P("compliance");
const INSPECTIONS = P("inspection");
const INSPECTION = P("inspection-detail");
const VIOLATIONS = P("violations");
const WARNINGS = P("violations-warnings");

const ANSWER: Beat[] = [
  {
    step: "Everything your safety team has to do — in one place",
    steps: [
      { img: COMPLIANCE, to: { x: 130, y: 142 }, hold: 1500 },
      { img: COMPLIANCE, to: { x: 472, y: 147 }, hold: 1300 }, // just right of the Overdue count
      { img: COMPLIANCE, to: { x: 1050, y: 142 }, hold: 1300 },
      // the first card: what's wrong, since when, and the rule behind it
      { img: COMPLIANCE, to: { x: 110, y: 293 }, zoom: { x: 0, y: 150, w: 640 }, hold: 3600 },
    ],
  },
  {
    step: "Inspections: what needs action — and exactly what to do",
    steps: [
      { img: INSPECTIONS, to: { x: 700, y: 400 }, hold: 1600 },
      { img: INSPECTION, to: { x: 330, y: 933 }, click: true, hold: 1500 },
      // Deadlines: sign the repairs within 15 days (49 CFR 396.9(d)) — late
      { img: INSPECTION, to: { x: 790, y: 650 }, zoom: { x: 590, y: 575, w: 600 }, hold: 4200 },
    ],
  },
  {
    step: "Violations: what's hurting you, and what keeps repeating",
    steps: [
      { img: VIOLATIONS, to: { x: 900, y: 300 }, hold: 1500 },
      { img: WARNINGS, to: { x: 1520, y: 94 }, click: true, hold: 1300 },
      // "Codes and DVIR repeats in the last 2 years"
      { img: WARNINGS, to: { x: 700, y: 300 }, zoom: { x: 330, y: 146, w: 920 }, hold: 4200 },
    ],
  },
];

// ------------------------------------------------------------------ slide 2: every case pushed to the finish
const CLAIM = P("claim-2");
const CRASH = P("crash");
const DISPUTE = P("dispute");

const CASES: Beat[] = [
  {
    step: "Claims: tasks and deadlines until it's closed",
    steps: [
      { img: CLAIM, to: { x: 700, y: 230 }, hold: 1400 },
      { img: CLAIM, to: { x: 306, y: 605 }, zoom: { x: 0, y: 268, w: 1170 }, hold: 4200 }, // past the end of the first task
      { img: CLAIM, to: { x: 85, y: 732 }, hold: 1600 },
    ],
  },
  {
    step: "Crashes: every step the law sets, on the clock",
    steps: [
      { img: CRASH, to: { x: 500, y: 300 }, hold: 1400 },
      { img: CRASH, to: { x: 760, y: 504 }, zoom: { x: 590, y: 440, w: 600 }, hold: 4200 }, // just below the driver's name
    ],
  },
  {
    step: "Disputes: we compile it — you just file the DataQ",
    steps: [
      { img: DISPUTE, to: { x: 500, y: 230 }, hold: 1300 },
      { img: DISPUTE, to: { x: 1087, y: 496 }, zoom: { x: 0, y: 262, w: 1180 }, hold: 2000 },
      { img: DISPUTE, to: { x: 1077, y: 553 }, zoom: { x: 0, y: 262, w: 1180 }, hold: 2600 },
    ],
  },
];

export const SAFETY: SlideDef[] = [
  {
    id: "s26-safety-answer", section: "safety", title: "Safety, with the answer on every screen", beats: 3,
    notes: [
      "Safety is built so even a beginner can run it: everything your safety team has to do is on one board — with the rule behind every item.",
      "Inspections show what needs action, and the inspection itself tells you what to do next, by when, and which regulation says so.",
      "Violations show what is actually hurting you — which codes and DVIR defects keep repeating — so you can push them into the pre-trip and stop them at the source.",
    ],
    render: ({ beat }) => <Scene title="Safety, with the answer on every screen" beats={ANSWER} beat={beat} />,
  },
  {
    id: "s27-safety-cases", section: "safety", title: "Every case pushed to the finish", beats: 3,
    notes: [
      "A claim never sits: Rooler gives the safety team the next task and every legal deadline until it's closed.",
      "Same for crashes — post-accident tests, the register, every date the law sets, tracked for you.",
      "Disputes: we compile the request and every document — you just file the DataQ challenge and Rooler watches for the decision.",
    ],
    render: ({ beat }) => <Scene title="Every case pushed to the finish" beats={CASES} beat={beat} />,
  },
];
