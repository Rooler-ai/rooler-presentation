"use client";
/**
 * Accounting, right after Dispatch — every beat is the real app, captured
 * (public/screens/page-*.png, recorded from the dev API and masked): the cursor
 * clicks through Accounts receivable, Drivers payable and Bills, and the camera
 * eases in where it makes the point. Nothing drawn over the captures but the cursor.
 * The last beat is the driver app (screens exported from the Rooler-AI Figma):
 * the driver's Statements and Balances, and the owner-operator's Statements —
 * the same app, other access — whose BL-000012 is the bill opened in beat 2.
 * The final beat: the same invoicing through Riley in a Telegram group — the driver
 * posts the POD, Riley reads it (DocScan), checks it, invoices, and the real AR capture
 * shows the row. The chat and the POD (public/figma/pod-4561.png, scripts/render-pod.mjs)
 * are mocks; they follow the capture's top row: load 4561 · INV-009811 · Liam Morales ·
 * CH Robinson · $2,450.00 · Dallas TX → Houston TX.
 * Then the dispatcher asks Riley to "Invoice the batch": Riley batches the five CH Robinson
 * invoices as BTC-000111 ($13,275.00, INV-009811 among them) while For Review sits beside the
 * phone and the card appears (page-ar-batches-before → page-ar-batches); then the real For Review
 * screen takes the stage (page-ar-batch*.png,
 * scripts/fixups.mjs "Invoice the batch") shows the batch: opened, Send to Posting →
 * Integration, Posted.
 */
import { useEffect, useState } from "react";
import { Check, CheckCheck, Image as ImageIcon } from "lucide-react";
import type { SlideDef } from "@/deck/engine/types";
import { DocScan } from "@/deck/ui/doc-scan";
import { FigmaPhone } from "@/deck/ui/figma-phone";
import { TgChat } from "@/deck/ui/tg-chat";
import { Hint } from "@/deck/ui/hint";
import { RileyBadge } from "@/shared/ui/icons/riley-logo";
import { Browser, img, Marks, P } from "./kit";
import { CaptureLoop, type LoopStep } from "./safety";

// Figma 7816:630 (driver Statements), 7816:763 (Balances) and 7820:92745 — the copy of
// 7816:630 with the owner-operator's bill BL-000012 (period, gross, deductions, net as in beat 2).
const DRIVER_STATEMENTS = "/figma/screen-driver-statements.png";
const DRIVER_BALANCES = "/figma/screen-driver-balances.png";
const OWNER_STATEMENTS = "/figma/screen-owner-statements.png";
const POD = img("/figma/pod-4561.png"); // 1600×1144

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
  { step: "Or just send it to Riley in Telegram", steps: [] },
];
const APP_BEAT = 3;
const TG_BEAT = 4;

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

// The Telegram beat, one loop: ms from its start for each phase.
// typed into the box, sent; Riley pings about the check-in; Liam sends the POD; Riley reads it and invoices;
// "Invoice the batch" typed and sent, Riley batches; the batch in AR, sent to posting
const ASK = "How is unloading going?";
const ASK2 = "Invoice the batch";
const TYPE_MS = 1700;
const TYPE2_MS = 1100;
const CHECKS = ["All pages", "Signed by receiver", "No damages", "No shortages", "22 of 22 pallets", "Details match load 4561"];
// For Review with BTC-000111 first (page px of the 1600×1000 captures, targets from
// .recorder/boxes-ar-batch*.json): the whole page, then a light zoom, the card, Send to Posting,
// the dialog's Integration, Posted.
const AR_ZOOM = { x: 0, y: 40, w: 1300 };
const AR_STEPS: LoopStep[] = [
  { img: P("ar-batches"), to: { x: 760, y: 960 }, hold: 0 }, // below the tables: the whole page (~2 s, until the zoom)
  { img: P("ar-batches"), to: { x: 130, y: 172 }, zoom: AR_ZOOM, hold: 600 }, // BTC-000111's card, between its number and "5 loads"
  { img: P("ar-batch"), to: { x: 130, y: 172 }, zoom: AR_ZOOM, click: true, hold: 1200 }, // opens its Batch loads
  { img: P("ar-batch-send"), to: { x: 1150, y: 236 }, zoom: AR_ZOOM, click: true, hold: 1000 }, // Send to Posting
  { img: P("ar-batch-posted"), to: { x: 1000, y: 552 }, zoom: AR_ZOOM, click: true, hold: 900 }, // Integration → Posted
  { img: P("ar-batch-posted"), to: { x: 244, y: 196 }, zoom: { x: 0, y: 80, w: 820 }, hold: 2400 }, // in on the card: Posted
];
// CaptureLoop: 300 ms lead-in, then per step 650 ms travel (+380 ms press) and its hold
const AR_MS = 300 + AR_STEPS.reduce((n, s) => n + 650 + (s.click ? 380 : 0) + s.hold, 0);
const TG = {
  type: 400, sent: 2400, ping: 4200, pod: 6400, read: 7300, check: [10400, 10700, 11000, 11300, 11600, 11900], reply: 12700,
  type2: 14200, sent2: 15600, read2: 16100, batched: 16900, reply2: 17700, ar: 19900, end: 19900 + AR_MS - 100,
};
// Beside the phone from the second message on: For Review in a window, cropped to its left
// 620 page px (the batch strip, readable), BTC-000111 appearing as Riley batches.
const PEEK_W = 696, PEEK_H = 794, PEEK_K = PEEK_W / 620;

function RileyTelegram() {
  const [t, setT] = useState(0);
  const [round, setRound] = useState(0);
  const [typed, setTyped] = useState(0);
  const [typed2, setTyped2] = useState(0);
  useEffect(() => {
    const marks = [0, TG.sent, TG.ping, TG.pod, TG.read, ...TG.check, TG.reply, TG.type2, TG.sent2, TG.read2, TG.batched, TG.reply2, TG.ar];
    const timers = marks.map((m) => setTimeout(() => setT(m), m));
    setTyped(0); setTyped2(0);
    // one letter at a time into the message box
    for (let i = 1; i <= ASK.length; i++) timers.push(setTimeout(() => setTyped(i), TG.type + (i * TYPE_MS) / ASK.length));
    for (let i = 1; i <= ASK2.length; i++) timers.push(setTimeout(() => setTyped2(i), TG.type2 + (i * TYPE2_MS) / ASK2.length));
    timers.push(setTimeout(() => { setT(0); setRound((r) => r + 1); }, TG.end));
    return () => timers.forEach(clearTimeout);
  }, [round]);
  if (t >= TG.ar) return <CaptureLoop key={round} steps={AR_STEPS} />;
  const replied = t >= TG.reply;
  const draft = t < TG.sent ? ASK.slice(0, typed) : t >= TG.type2 && t < TG.sent2 ? ASK2.slice(0, typed2) : "";
  return (
    <>
      <div className="at-stage" key={round}>
        <TgChat title="Truck 214 · Liam Morales" members="4 members, 3 online" height={840} large draft={draft}>
          {t >= TG.sent && <div className="rl-m out tg-in"><p>{ASK}</p><time>15:12 <CheckCheck /></time></div>}
          {t >= TG.ping && (
            <div className="tg-row tg-in">
              <span className="tg-av riley"><RileyBadge className="rl-badge" /></span>
              <div className="rl-m in tail riley-msg">
                <em>Riley</em>
                <p><span className="tg-at">@Liam</span> it&apos;s been about 2 hours since you checked in at Bayou. If it takes any longer, I&apos;ll notify the broker about detention — lmk<time>15:14</time></p>
              </div>
            </div>
          )}
          {t >= TG.pod && (
            <div className="tg-row tg-in">
              <span className="tg-av" style={{ background: "linear-gradient(#FF885E,#FF516A)" }}>LM</span>
              <div className="rl-m in tail">
                <em>Liam Morales</em>
                <img className="rl-pod" src={POD} alt="" />
                <span className="rl-file"><ImageIcon />POD_4561.jpg</span>
                <p>Delivered, 22 of 22. POD attached<time>15:33</time></p>
              </div>
            </div>
          )}
          {t >= TG.read && (
            <div className="tg-row tg-in">
              <span className="tg-av riley"><RileyBadge className="rl-badge" /></span>
              <div className="rl-m in tail riley-msg">
                <em>Riley</em>
                {replied ? (
                  <p>POD attached to load 4561. Invoice INV-009811 created for CH Robinson — $2,450.00, ready to send in Accounts receivable ✅<time>15:33</time></p>
                ) : <p className="rl-typing">Reading the POD…</p>}
              </div>
            </div>
          )}
          {t >= TG.sent2 && <div className="rl-m out tg-in"><p>{ASK2}</p><time>15:34 <CheckCheck /></time></div>}
          {t >= TG.read2 && (
            <div className="tg-row tg-in">
              <span className="tg-av riley"><RileyBadge className="rl-badge" /></span>
              <div className="rl-m in tail riley-msg">
                <em>Riley</em>
                {t >= TG.reply2 ? (
                  <p>Done — I batched 5 invoices for CH Robinson ($13,275.00, INV-009811 included) into BTC-000111 for factoring ✅<time>15:34</time></p>
                ) : <p className="rl-typing">Batching the invoices…</p>}
              </div>
            </div>
          )}
        </TgChat>
        {t >= TG.type2 ? (
          <Browser width={PEEK_W} height={PEEK_H}>
            <div style={{ position: "relative", width: PEEK_W, height: PEEK_H, overflow: "hidden", background: "#fff" }}>
              {[P("ar-batches-before"), P("ar-batches")].map((src, i) => (
                <img key={src} src={src} alt="" style={{ display: (t >= TG.batched) === (i === 1) ? "block" : "none", width: 1600 * PEEK_K, height: "auto", maxWidth: "none" }} />
              ))}
            </div>
          </Browser>
        ) : (
          <div className="at-card" style={{ visibility: t >= TG.read ? "visible" : "hidden" }}>
            <div className="at-card-head"><RileyBadge className="rl-badge" />Riley is reading the POD</div>
            <DocScan src={POD} width={560} height={658} running={t >= TG.read} passes={2} />
            <div className="at-checks">
              {CHECKS.map((c, i) => <span key={c} className={t >= TG.check[i]! ? "on" : ""}><Check />{c}</span>)}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function Scene({ beat }: { beat: number }) {
  const b = BEATS[Math.min(beat, BEATS.length - 1)]!;
  return (
    <section className="slide on">
      {beat === 2 && <Hint y={790} lines={["Owner statements, generated for you", "Settling with owner-operators used to be a headache —", "now it's one click, and they see it in their app"]} />}
      {beat === TG_BEAT && <Hint y={790} lines={["Accounting, simplified end to end", "POD → invoice → factoring, from one chat"]} />}
      <Marks />
      <div className="score-head">
        <div className="eyebrow"><i className="dash" style={{ background: "var(--fuel)" }} />Accounting</div>
        <h2 className="display">Money in, money out — reconciled</h2>
        <div className="steps">
          {BEATS.map((s, i) => <div key={s.step} className={beat === i ? "on" : ""}>{s.step}</div>)}
        </div>
      </div>
      {beat >= TG_BEAT ? <RileyTelegram /> : beat === APP_BEAT ? <AppPhones /> : <CaptureLoop key={beat} steps={b.steps} />}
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
    "And you don't even have to open Rooler: the driver drops the POD in the group, Riley checks it and invoices the load, \"invoice the batch\" bundles the broker's invoices in the same chat, and the batch goes to posting right there in Accounts receivable.",
  ],
  render: ({ beat }) => <Scene beat={beat} />,
};
