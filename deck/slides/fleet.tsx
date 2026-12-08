"use client";
/**
 * Fleet — the breadth of the Fleet module (sidebar: Trucks, Issues, Maintenance,
 * Work Orders, PTI, Inventory), one slide, each beat looping on its own:
 *   0  the truck page: the cursor flips Main → PTI → History (everything stored on one record)
 *   1  PTI: the driver taps the PTI task on the phone and saves the failed step (Figma phone screens in
 *      FigmaPhone); the inspection appears on top of the PTI list, the cursor opens it, the AI finding shows
 *   2  Cases board → the case page (the user's Figma, new design 8621:151907; masked copy "Cases (deck)" 8685:26058:
 *      IS-000024 GL5330 engine derate — the desk calling shops and asking for approval)
 *   3  Maintenance (the new Figma design): PM plan → All items → #4 GL4761 oil change
 *   4  Work orders: from item #4, "Open work order" → WO-000061 → its line items
 *   5  Inventory types
 * Captures: tab-truck-*.png (capture-tabs.mjs), page-*.png (capture-pages.mjs; work orders,
 * maintenance, the issues list, PTI-019098 and inventory data from fixups.mjs "Fleet slide").
 * Figma qACvR0s9rEd08qvY9jio0m: /figma/pti-phone-tasks.png (7830:98110, padded white below the sheet),
 * /figma/pti-phone-step.png (7830:98202), /figma/pti-desk-detail.png (the copy "PTI desktop · Main (deck)"
 * 7870:94913 — driver and reference changed in the copy only — top bar cropped, 1332 px wide) and
 * /figma/issue-detail.png (7828:92936, cropped to the page without the app's sidebar and top bar, 1660 px
 * wide; real names painted over); /figma/maint-list.png, maint-item.png, maint-wo.png (the copies
 * "Maintenance · All items (deck)" 7920:97219, 7886:95087 as is, "Work order WO-000061 · draft (deck)"
 * 7920:97991 — names changed in the copies only; app sidebar and top bar cropped, 1660 px wide) and
 * /figma/maint-pm.png (the copy "Maintenance · PM plan (deck)" 7925:98062, cropped the same way).
 */
import { useEffect, useState } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { DeckCursor, type CursorState } from "@/deck/ui/cursor";
import { FigmaPhone } from "@/deck/ui/figma-phone";
import { Browser, img, Marks, P, S } from "./kit";
import { Hint } from "@/deck/ui/hint";
import { TrailerStage } from "./trailers";
import POS from "@/public/screens/tab-cursor.json";

const W = 1164;
const H = 790;
const K = W / 1600; // page px → window px
const TRAVEL = 650;

type Rect = { x: number; y: number; w: number };
type Pt = { x: number; y: number };

const SHOT = {
  main: S("tab-truck-main"), pti: S("tab-truck-pti"), history: S("tab-truck-history"),
  issues: img("/figma/cases-board-v2.png"), issue: img("/figma/case-detail.png"),
  mPm: img("/figma/maint-pm.png"), mList: img("/figma/maint-list.png"), mItem: img("/figma/maint-item.png"), mWo: img("/figma/maint-wo.png"),
  inv: P("inventory"), invAsset: img("/figma/inv-asset.png"), invDriver: img("/figma/inv-driver.png"),
  ptiList: P("pti"), ptiNew: P("pti-new"), ptiDesk: img("/figma/pti-desk-detail.png"),
};
type Shot = keyof typeof SHOT;
const PHONE = { tasks: img("/figma/pti-phone-tasks.png"), step: img("/figma/pti-phone-step.png") };
// beat 1 — the phone on the window's right edge (section px), and what the driver taps on it
const PH = { x: 1560, y: 236, w: 300 };
const TASK_CARD: Pt = { x: 1712, y: 446 }; // Nov 5, 2026 · PTI Service · Pending
const SAVE_BTN: Pt = { x: 1709, y: 795 }; // Save answer
const PTI_ROW: Pt = { x: 120, y: 160 }; // PTI-019098 on top of the list (page px)
const PTI_LIST_CAM: Rect = { x: 0, y: 0, w: 1300 };
// the PTI page (1332 px wide, drawn 1164 wide: page px = ×1600/1332): submitted card + AI Review
const PTI_DESK_CAM: Rect = { x: 880, y: 45, w: 720 };
// window content origin in section px (score-window at 660, 96 + the browser bar)
const WIN = { x: 660, y: 142 };
const toSection = (p: Pt, cam: Rect | null): Pt => {
  const z = cam ? 1600 / cam.w : 1;
  return { x: WIN.x + (p.x - (cam?.x ?? 0)) * K * z, y: WIN.y + (p.y - (cam?.y ?? 0)) * K * z };
};

const tab = (t: string): Pt => {
  const c = (POS as Record<string, Pt>)[`truck-${t}`]!;
  // the tab's lower-right corner, the fingertip just past the label: the label stays readable
  const dx: Record<string, number> = { main: 41, pti: 34, history: 40 };
  return { x: c.x + (dx[t] ?? 30), y: c.y + 14 };
};

// the camera per state (page px): what the beat is about, big enough to read
const CAM: Partial<Record<Shot, Rect>> = {
  main: { x: 0, y: 0, w: 1400 }, pti: { x: 0, y: 0, w: 1400 }, history: { x: 0, y: 0, w: 1400 },
  inv: { x: 0, y: 0, w: 1000 },
};
const ISSUE_ROW: Pt = { x: 420, y: 362 }; // GL5330 engine derate, in Sourcing on the cases board
// the issue page is 1660 px wide, drawn 1164 wide like the captures: its page px are ×1600/1660
const ISSUE_CAM: Rect = { x: 0, y: 40, w: 1220 }; // the stage bar + "Needs you: approve the repair"
const ISSUE_CAM2: Rect = { x: 0, y: 470, w: 1220 }; // the shops the desk called, what happened, the diagnosis
// beat 3 — the maintenance screens are 1660 px wide too (page px ×1600/1660)
const M_PM_CAM: Rect = { x: 0, y: 150, w: 1190 }; // the tabs and next week's plan: every visit in a gap between loads
const M_TAB_ALL: Pt = { x: 112, y: 188 }; // the "All items" tab
const M_LIST_CAM: Rect = { x: 0, y: 40, w: 1400 }; // summary tiles + every item, due status, next visit
const M_ROW: Pt = { x: 112, y: 431 }; // #4 Oil change · GL4761 · 13 days overdue
const M_ITEM_CAM: Rect = { x: 0, y: 120, w: 1200 }; // where it stands: by date / by miles, was due, next visit
const M_OPEN_WO: Pt = { x: 104, y: 511 }; // "Open work order"
const M_WO_CAM: Rect = { x: 0, y: 60, w: 1200 }; // stage, when, where, estimate, what it clears
const M_WO_CAM2: Rect = { x: 0, y: 925, w: 1200 }; // line items: parts, labor, the item each line clears

// beat 5 — the inventory screens are Figma frames 1920 px wide (masked "(deck)" copies of 6629:150919 and
// 6738:165803), drawn 1164 wide like the captures: their page px are ×1600/1920
const INV_ROW: Pt = { x: 206, y: 292 }; // a row on the inventory list
const A_CAM1: Rect = { x: 216, y: 100, w: 1040 }; // "receipt waiting on Daniel Brooks" + every handoff, signed, with its condition
const A_CAM2: Rect = { x: 1010, y: 300, w: 590 }; // asset info and the current assignment: who has it, given out by whom, its value
const A_DRIVER: Pt = { x: 1452, y: 582 }; // "Daniel Brooks" → the driver's inventory tab
const D_CAM: Rect = { x: 690, y: 100, w: 910 }; // what this driver is responsible for: receipts, value on file

const STEPS = [
  "One truck — everything stored",
  "Pre-trips from the driver app",
  "Cases — the desk works every one until it's fixed",
  "Maintenance — the PM plan and every item",
  "Work orders — approved, booked, done",
  "Inventory — signed off, valued, ready for the driver",
  "Trailers — every one located, never lost",
];
const TRAILER_BEAT = 6;

function Scene({ beat }: { beat: number }) {
  const [shot, setShot] = useState<Shot>("main");
  const [cam, setCam] = useState<Rect | null>(CAM.main!);
  const [at, setAt] = useState<Pt>(tab("main"));
  const [cursor, setCursor] = useState<CursorState>("hover");
  const [hidden, setHidden] = useState(false);
  const [snap, setSnap] = useState(true); // a new beat / a new loop opens without the camera easing
  const [phone, setPhone] = useState<keyof typeof PHONE | null>(null);
  const [sAt, setSAt] = useState<Pt>({ x: 1300, y: 760 }); // beat 1: the cursor over phone and window
  const [sCur, setSCur] = useState<CursorState>("move");

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, fn: () => void) => { timers.push(setTimeout(fn, ms)); };
    // travel → hover → press → the new state
    const click = (t0: number, to: Pt, then: () => void) => {
      after(t0, () => { setCursor("move"); setAt(to); });
      after(t0 + TRAVEL, () => setCursor("hover"));
      after(t0 + TRAVEL + 180, () => setCursor("press"));
      after(t0 + TRAVEL + 380, () => { setCursor("hover"); then(); });
    };
    const hover = (t0: number, to: Pt) => {
      after(t0, () => { setCursor("move"); setAt(to); });
      after(t0 + TRAVEL, () => setCursor("hover"));
    };
    const loop = (period: number, run: () => void) => {
      run();
      const id = setInterval(run, period);
      return () => clearInterval(id);
    };
    let stop = () => {};
    setHidden(false); setPhone(null);
    const cut = () => { setSnap(true); after(80, () => setSnap(false)); };
    cut();

    if (beat === 0) {
      setShot("main"); setCam(CAM.main!); setAt(tab("main")); setCursor("hover");
      const order: Shot[] = ["pti", "history", "main"];
      stop = loop(order.length * 2900, () =>
        order.forEach((s, i) => click(900 + i * 2900, tab(s), () => setShot(s))));
    } else if (beat === 1) {
      // section-level cursor: travel → press → the new state
      const tap = (t0: number, to: Pt, then: () => void) => {
        after(t0, () => { setSCur("move"); setSAt(to); });
        after(t0 + TRAVEL, () => setSCur("hover"));
        after(t0 + TRAVEL + 180, () => setSCur("press"));
        after(t0 + TRAVEL + 380, () => { setSCur("hover"); then(); });
      };
      stop = loop(14000, () => {
        setHidden(true); setShot("ptiList"); setCam(PTI_LIST_CAM); setPhone("tasks"); setSCur("move"); setSAt({ x: 1380, y: 700 });
        tap(500, TASK_CARD, () => setPhone("step"));
        tap(2500, SAVE_BTN, () => {});
        after(3500, () => setShot("ptiNew")); // the driver sent it: it is on top of the list
        tap(4300, toSection(PTI_ROW, PTI_LIST_CAM), () => { setShot("ptiDesk"); setCam(null); setPhone(null); });
        after(4300 + TRAVEL + 1000, () => { setSCur("move"); setSAt({ x: 1500, y: 1000 }); setCam(PTI_DESK_CAM); });
      });
    } else if (beat === 2) {
      stop = loop(15000, () => {
        cut(); setShot("issues"); setCam(null); setHidden(false); setCursor("move"); setAt({ x: 1470, y: 1000 });
        click(4200, ISSUE_ROW, () => { cut(); setShot("issue"); setCam(null); });
        after(4200 + TRAVEL + 380 + 1500, () => { setHidden(true); setCam(ISSUE_CAM); });
        after(10200, () => setCam(ISSUE_CAM2));
      });
    } else if (beat === 3) {
      // every new screen shows in full first (the camera cut to unzoomed on the swap), then eases in
      const REST: Pt = { x: 1560, y: 770 }; // off the content, bottom right of the page
      stop = loop(15500, () => {
        cut(); setShot("mPm"); setCam(null); setHidden(false); setCursor("move"); setAt({ x: 900, y: 860 });
        after(1500, () => setCam(M_PM_CAM));
        hover(1700, { x: 640, y: 560 }); // drifts over the plan grid while the camera eases in
        after(4300, () => setCam(null));
        click(5000, M_TAB_ALL, () => { cut(); setShot("mList"); setCam(null); });
        after(7600, () => setCam(M_LIST_CAM));
        click(9000, M_ROW, () => { cut(); setShot("mItem"); setCam(null); });
        after(10100, () => { setCursor("move"); setAt(REST); });
        after(12400, () => setCam(M_ITEM_CAM)); // the item in full for 2 s+, then where it stands
      });
    } else if (beat === 4) {
      const REST: Pt = { x: 1560, y: 770 };
      stop = loop(12500, () => {
        cut(); setShot("mItem"); setCam(null); setHidden(false); setCursor("move"); setAt(REST);
        click(900, M_OPEN_WO, () => { cut(); setShot("mWo"); setCam(null); });
        after(2050, () => { setCursor("move"); setAt(REST); });
        after(4100, () => { setHidden(true); setCam(M_WO_CAM); }); // the work order in full for 2 s+, then zoom
        after(7600, () => setCam(M_WO_CAM2)); // the line items
      });
    } else {
      // the list → one asset: every handoff signed, its value → the driver it's signed out to
      const REST: Pt = { x: 1560, y: 770 };
      stop = loop(21000, () => {
        cut(); setShot("inv"); setCam(null); setHidden(false); setCursor("move"); setAt({ x: 700, y: 700 });
        after(1200, () => setCam(CAM.inv!));
        hover(1400, INV_ROW);
        after(3600, () => setCam(null));
        click(4200, INV_ROW, () => { cut(); setShot("invAsset"); setCam(null); });
        after(5400, () => { setCursor("move"); setAt(REST); });
        after(7000, () => { setHidden(true); setCam(A_CAM1); });
        after(10400, () => setCam(A_CAM2));
        after(13600, () => { setCam(null); setHidden(false); });
        click(14200, A_DRIVER, () => { cut(); setShot("invDriver"); setCam(null); });
        after(15400, () => { setCursor("move"); setAt(REST); });
        after(16600, () => { setHidden(true); setCam(D_CAM); });
      });
    }
    return () => { stop(); timers.forEach(clearTimeout); };
  }, [beat]);

  const z = cam ? 1600 / cam.w : 1;
  const camStyle = cam ? `translate(${-cam.x * K * z}px, ${-cam.y * K * z}px) scale(${z})` : "none";

  return (
    <section className="slide on">
      {beat === 5 && <Hint y={860} lines={["No more lost or damaged gear", "Signed out in good shape, signed back the same way", "New driver? The truck's ready and stocked on day one"]} />}
      {beat === 3 && <Hint y={880} lines={["An intelligent PM plan", "Service planned between loads — no missed runs", "and the AI calls the shop to book it"]} />}
      <Marks />
      <div className="score-head">
        <div className="eyebrow"><i className="dash" style={{ background: "var(--fleet)" }} />Fleet</div>
        <h2 className="display">Your whole fleet, handled</h2>
        <div className="steps">
          {STEPS.map((s, i) => <div key={s} className={i === beat ? "on" : ""}>{s}{i === TRAILER_BEAT && <span className="beta-chip">Beta</span>}</div>)}
        </div>
      </div>
      {beat === TRAILER_BEAT && <TrailerStage />}
      {beat !== TRAILER_BEAT && <div className="score-window">
        <Browser width={W} height={H}>
          <div className="bk-view">
            <div className="bk-cam" style={{ transform: camStyle, ...(snap ? { transition: "none" } : {}) }}>
              {(Object.keys(SHOT) as Shot[]).map((k) => (
                <img key={k} src={SHOT[k]} alt="" style={{ position: "absolute", left: 0, top: 0, width: W, maxWidth: "none", opacity: k === shot ? 1 : 0 }} />
              ))}
              <div style={{ position: "absolute", inset: 0, opacity: hidden ? 0 : 1, transition: "opacity .25s" }}>
                <DeckCursor x={at.x * K} y={at.y * K} state={cursor} moveMs={TRAVEL} height={92 / z} />
              </div>
            </div>
          </div>
        </Browser>
      </div>}
      {/* beat 1: the driver's phone on the window's right edge, and a cursor that moves between the two */}
      {beat === 1 && (
        <>
          {phone && (
            <div style={{ position: "absolute", left: PH.x, top: PH.y, zIndex: 20 }}>
              <FigmaPhone screen={PHONE[phone]} width={PH.w} alt="Driver app — PTI" />
            </div>
          )}
          <div style={{ position: "absolute", inset: 0, zIndex: 30, pointerEvents: "none", opacity: shot === "ptiDesk" && cam ? 0 : 1, transition: "opacity .25s" }}>
            <DeckCursor x={sAt.x} y={sAt.y} state={sCur} moveMs={TRAVEL} />
          </div>
        </>
      )}
    </section>
  );
}

export const FLEET: SlideDef[] = [{
  id: "fleet", section: "fleet", title: "Your whole fleet, handled", beats: STEPS.length,
  notes: [
    "Every truck is one record: its papers, pre-trips, inspections, fuel and tolls, inventory, claims and everyone who has driven it — all stored in one place.",
    "The driver does the pre-trip on the phone, and anything that fails reaches your fleet team the same minute — with AI already checking the photos.",
    "Every problem with a truck or trailer becomes a case, and the desk works it from the moment it comes in until it's fixed and checked — triage, sourcing, booked, in the shop, verify. You only see what waits on you. Here a fault code derates an engine: the truck is held, the desk calls the shops around it, brings back quotes and asks you to approve one — then books the bay and sends the driver directions.",
    "The desk plans every service on every truck into the gaps between loads, and every rule is tracked by date and miles, so nothing comes due unseen.",
    "What's due becomes one work order — the slot, the shop, parts, labor and cost — ready for you to approve, then booked and closed out on its own.",
    "And inventory — this is onboarding. Every device and part on a truck — ELD, tablet, tires — is handed over with an e-signed receipt: the giver signs it's in good condition, the driver signs to receive it and returns it the same way. So the truck is ready before the driver shows up, nothing walks off, and you know the value of your inventory at all times — down to what each driver is responsible for.",
    "New, in beta: trailers. Every trailer has a whereabouts — hooked to a driver, dropped at a yard or a customer, or unknown — and since when. Every hour the monitor looks for trailers sitting too long, trailers nobody can find and customer trailers due back, and opens a task for Dispatch. Here 5310 has sat three days at the yard. The driver picks it up in the app and photographs it all the way around; the photos go into the trailer's history as proof of condition, and the pickup closes the task by itself. No lost trailers, no late fees on customer trailers.",
  ],
  render: ({ beat }) => <Scene beat={beat} />,
}];
