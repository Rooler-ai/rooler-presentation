"use client";
/**
 * Accounting, right after Dispatch — every beat is the real app, captured
 * (public/screens/page-*.png, recorded from the dev API and masked): the cursor
 * clicks through Accounts receivable, Drivers payable and Bills, and the camera
 * eases in where it makes the point. Nothing drawn over the captures but the cursor.
 * The last beat is the driver app (screens exported from the Rooler-AI Figma):
 * the driver's Statements and Balances, and the owner-operator's Statements —
 * the same app, other access — whose BL-000012 is the bill opened in beat 2.
 */
import { useEffect, useState } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { FigmaPhone } from "@/deck/ui/figma-phone";
import { Marks, P } from "./kit";
import { CaptureLoop, type LoopStep } from "./safety";

// Figma 7816:630 (driver Statements), 7816:763 (Balances) and 7820:92745 — the copy of
// 7816:630 with the owner-operator's bill BL-000012 (period, gross, deductions, net as in beat 2).
const DRIVER_STATEMENTS = "/figma/screen-driver-statements.png";
const DRIVER_BALANCES = "/figma/screen-driver-balances.png";
const OWNER_STATEMENTS = "/figma/screen-owner-statements.png";

// All points are page px of the 1600×1000 captures.
const BEATS: { step: string; steps: LoopStep[] }[] = [
  {
    step: "Invoice and reconcile from one screen",
    steps: [
      { img: P("ar"), to: { x: 700, y: 520 }, hold: 1100 },
      { img: P("ar"), to: { x: 878, y: 172 }, hold: 1200 }, // a batch to invoice: beside its amount
      { img: P("ar"), to: { x: 390, y: 347 }, hold: 1200 }, // a load's invoice
      { img: P("ar-recon"), to: { x: 357, y: 72 }, click: true, hold: 1300 }, // Reconciliation
      { img: P("ar-reconciliation"), to: { x: 35, y: 227 }, click: true, hold: 900 }, // #13
      { img: P("ar-reconciliation"), to: { x: 1000, y: 380 }, zoom: { x: 0, y: 50, w: 1100 }, hold: 3600 },
    ],
  },
  {
    step: "Driver pay with running balances",
    steps: [
      { img: P("ap-runs"), to: { x: 700, y: 520 }, hold: 1000 },
      { img: P("ap-run"), to: { x: 178, y: 315 }, click: true, hold: 1200 }, // PR-000052: the statement number's lower-right end
      { img: P("ap-settlement"), to: { x: 115, y: 307 }, click: true, hold: 1400 }, // the driver's statement
      { img: P("ap-settlement-balances"), to: { x: 832, y: 200 }, click: true, hold: 900 }, // Balances
      { img: P("ap-settlement-balances"), to: { x: 500, y: 370 }, zoom: { x: 0, y: 60, w: 1000 }, hold: 3800 },
    ],
  },
  {
    step: "Owner-operators get a statement",
    steps: [
      { img: P("bill-batch"), to: { x: 700, y: 520 }, hold: 1000 },
      { img: P("bill-batch"), to: { x: 528, y: 314 }, hold: 1300 }, // Owner Statement: the fingertip just under the label's end, so it stays readable
      { img: P("bill"), to: { x: 114, y: 297 }, click: true, hold: 900 },
      { img: P("bill"), to: { x: 300, y: 200 }, zoom: { x: 0, y: 0, w: 900 }, hold: 2600 },
      // View PDF (the top-right corner): the statement the owner-operator gets
      { img: P("bill-pdf"), to: { x: 1566, y: 26 }, click: true, hold: 1200 },
      { img: P("bill-pdf"), to: { x: 1450, y: 696 }, zoom: { x: 840, y: 258, w: 760 }, hold: 4200 }, // Net pay
    ],
  },
  { step: "Drivers and owner-operators see it in the app", steps: [] },
];
const APP_BEAT = BEATS.length - 1;

/** Two phones: the driver's Statements ↔ Balances on its own, the owner-operator's Statements. */
function AppPhones() {
  const [tab, setTab] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTab((v) => 1 - v), 3400);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="ac-phones">
      <figure className="ac-phone">
        <figcaption>Driver · <b>{tab ? "Balances" : "Statements"}</b></figcaption>
        <div className="ac-swap">
          <div className={tab ? "" : "on"}><FigmaPhone screen={DRIVER_STATEMENTS} width={372} alt="Driver app — statements" /></div>
          <div className={tab ? "on" : ""}><FigmaPhone screen={DRIVER_BALANCES} width={372} alt="Driver app — balances" /></div>
        </div>
      </figure>
      <figure className="ac-phone">
        <figcaption>Owner-operator · <b>Statements</b></figcaption>
        <FigmaPhone screen={OWNER_STATEMENTS} width={372} alt="Owner-operator — statements" />
      </figure>
    </div>
  );
}

function Scene({ beat }: { beat: number }) {
  const b = BEATS[Math.min(beat, BEATS.length - 1)]!;
  return (
    <section className="slide on">
      <Marks />
      <div className="score-head">
        <div className="eyebrow"><i className="dash" style={{ background: "var(--fuel)" }} />Accounting</div>
        <h2 className="display">Money in, money out — reconciled</h2>
        <div className="steps">
          {BEATS.map((s, i) => <div key={s.step} className={beat === i ? "on" : ""}>{s.step}</div>)}
        </div>
      </div>
      {beat >= APP_BEAT ? <AppPhones /> : <CaptureLoop key={beat} steps={b.steps} />}
    </section>
  );
}

export const ACCOUNTING: SlideDef = {
  id: "s05-accounting", section: "accounting", title: "Money in, money out — reconciled", beats: BEATS.length,
  notes: [
    "Your AR team works from one screen: invoice what's ready, then reconcile the broker's payment right there — every short pay shows up as a difference.",
    "Driver pay comes with running balances: fines and advances come off settlement by settlement, and you always see what's left.",
    "Owner-operators get their own statement — gross, deductions, net — built from their loads and paid from the same place.",
    "And nobody has to call the office about their pay: drivers and owner-operators open the same app and see every statement and every balance themselves.",
  ],
  render: ({ beat }) => <Scene beat={beat} />,
};
