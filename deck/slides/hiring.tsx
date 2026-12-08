"use client";
/**
 * Hiring that runs itself — one scene on the dispatch-blocks pattern: one
 * window, steps on the left, loops that play by themselves.
 *   0 every lead in one pipeline (kanban + the apply page on a phone)
 *   1 consents and the application, signed on the phone: the candidate's own pages
 *     (/hiring/consents, /hiring/applications — scripts/capture-hiring-phone.mjs) beside his
 *     Pipeline tab, which updates as he signs: the waiting-on rows go, steps 1 and 2 turn Done
 *     (three captures of the candidate page; all mock data, scripts/fixups.mjs "hiring-phone")
 *   2 a new lead's card fills in by itself and moves to Applicant (mock card)
 *   3 click into a candidate; two steps tick to Done (app label "Completed · <date>")
 *   4 the hiring schedule
 *   5 Eligible again: an archived candidate comes back above Lead and is
 *     re-engaged (the app's group, labels and buttons; the "because" line is
 *     written by the backend and mocked here)
 *   6 E-sign: the new hire's package, sent today, flips to Completed — every
 *     document "Driver signed" — as the driver signs on the phone (two
 *     captures of the app's E-sign page; the packages are mock data,
 *     scripts/fixups.mjs "E-sign")
 * Names on the mocks are fake.
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { DeckCursor, type CursorState } from "@/deck/ui/cursor";
import { FigmaPhone } from "@/deck/ui/figma-phone";
import { Hint } from "@/deck/ui/hint";
import { IconLink03, IconUsers01, IconSearchLg } from "@/shared/ui/icons/untitled-icons";
import { Browser, Marks, P, S } from "./kit";

const KANBAN = P("candidates-kanban");
const CANDIDATE = P("candidate");
const SCHEDULE = P("hiring-schedule");
const APPLY = P("apply");
const ESIGN = P("esign");
const ESIGN_SIGNED = P("esign-signed");
// "Consents and the application": Marcus Reed's Pipeline tab — 0 as sent · 1 consents signed · 2 application signed
const PIPELINE = [P("candidate-marcus-0"), P("candidate-marcus-1"), P("candidate-marcus-2")];
// …and his phone, tap by tap (390×776 CSS px pages — short of the screen, so the sticky button clears the rounded bottom, public/screens/phone-*.png)
const PH = {
  c0: S("phone-consents-0"), c1: S("phone-consents-1"), c2: S("phone-consents-2"), c3: S("phone-consents-3"), c4: S("phone-consents-4"),
  a0: S("phone-app-0"), a1: S("phone-app-1"), a2: S("phone-app-2"), a3: S("phone-app-3"), a4: S("phone-app-4"), a5: S("phone-app-5"), a6: S("phone-app-6"),
};
type PhoneShot = keyof typeof PH;
// where each tap lands on the phone page (CSS px, .recorder/boxes-hiring-phone.json)
const TAP = {
  tick: { x: 33, y: 627 }, intent: { x: 33, y: 621 }, sign: { x: 230, y: 712 },
  share: { x: 37, y: 565 }, complete: { x: 230, y: 684 }, appIntent: { x: 37, y: 457 }, appSign: { x: 230, y: 654 },
};
// the phone beside the window (stack px) and the page inside its screen (Figma frame geometry, figma-phone.tsx)
const PHONE = { x: 914, y: 96, w: 330 };
const PHONE_H = PHONE.w * (920.69 / 451.48);
const SCR = { x: PHONE.x + (21.69 / 451.48) * PHONE.w, y: PHONE.y + (19.52 / 920.69) * PHONE_H, w: (407.73 / 451.48) * PHONE.w, h: (882.37 / 920.69) * PHONE_H };
const PAD_TOP = 36; // FigmaPhone padTop (px of the 882-high screen)
const onPhone = (p: { x: number; y: number }) => ({ x: SCR.x + (p.x * SCR.w) / 390, y: SCR.y + (PAD_TOP / 882.37) * SCR.h + (p.y * SCR.w) / 390 });
const PHONE_REST = { x: 760, y: 610 }; // stack px: between the window's steps and the phone
const MARCUS_Z = 1.4; // the camera on "What we are waiting on" and the first steps (page x 0…, y 0…)

const W = 1164;
const H = 790;
const K = W / 1600; // page px → window px
const TRAVEL = 650;
const SCHED_H = 360; // the schedule capture is empty below this (page px)
// "The AI calls": the camera on the Lead and Applicant columns and the counters above them (page px)
const AI_ZOOM = { x: 0, y: 196, w: 820 };
const AI_Z = 1600 / AI_ZOOM.w;
const AI_REST = { x: 560, y: 640 };     // the cursor's resting spot, inside the zoomed view
const GRAB = { x: 230, y: 372 };        // Marcus Reed's card header in Lead
const DROP = { x: 548, y: 372 };        // the same spot, one column over (Applicant)
const DRAG_MS = 800;
const ESIGN_Z = 1.25; // E-sign: the camera on the header, the cards and the first package (page px 0…776), Last activity whole
const ESIGN_H = Math.round(776 * ESIGN_Z * K);

const STEPS = [
  "Every lead, one pipeline",
  "Consents and the application — signed on the phone",
  "The AI calls, the driver applies",
  "Checks run by themselves",
  "Orientation and road test, booked",
  "Lost candidates come back on their own",
  "E-sign — documents signed from the phone",
];

const SOURCES = [
  { key: "boards", x: 960, y: 30, icon: <IconSearchLg />, label: "Job boards" },
  { key: "link", x: 940, y: 560, icon: <IconLink03 />, label: "Your apply link" },
  { key: "ref", x: -70, y: -30, icon: <IconUsers01 />, label: "Referrals" },
];

// ---------------------------------------------------------------- page-px mocks (app style)
const ink = "#1F2024";
const ink2 = "#6B6F7B";
const line = "#E6E7EA";
const font: CSSProperties = { fontFamily: '"Geist", system-ui, sans-serif', letterSpacing: 0, textRendering: "geometricPrecision", fontKerning: "normal" };

/** A slice of the kanban capture, drawn at page px — used to push real cards down. */
function Slice({ x, y, w, h, dy }: { x: number; y: number; w: number; h: number; dy: number }) {
  return (
    <div style={{ position: "absolute", left: x, top: y + dy, width: w, height: h, backgroundImage: `url(${KANBAN})`, backgroundSize: "1600px auto", backgroundPosition: `${-x}px ${-y}px` }} />
  );
}

/** Covers a column's cards (x, from y 340 down) with its background, then shows them pushed down by dy. */
function Pushed({ x, w, dy, children }: { x: number; w: number; dy: number; children: ReactNode }) {
  const top = 340;
  return (
    <div style={{ position: "absolute", left: x, top, width: w, height: 1000 - top - 18, overflow: "hidden", background: "#F8F8F8" }}>
      <div style={{ position: "absolute", left: -x, top: -top, width: 1600, height: 1000 }}>
        <Slice x={x} y={top} w={w} h={1000 - top} dy={dy} />
        {children}
      </div>
    </div>
  );
}

/** A number over the capture (count chips, KPI). */
function Num({ x, y, w, h, size, children, chip }: { x: number; y: number; w: number; h: number; size: number; children: ReactNode; chip?: boolean }) {
  return (
    <div style={{ ...font, position: "absolute", left: x, top: y, width: w, height: h, display: "grid", placeItems: chip ? "center" : "center start", background: chip ? "#fff" : "#F8F8F8", borderRadius: chip ? 99 : 0, fontSize: size, fontWeight: chip ? 400 : 500, color: chip ? ink2 : ink }}>
      {children}
    </div>
  );
}

type CardState = { call: string; note?: string; steps: number; status: string };
/** A candidate card in the kanban's style (page px, 298 wide). */
function LeadCard({ x, y, name, place, s, live }: { x: number; y: number; name: string; place: string; s: CardState; live?: boolean }) {
  const row = (k: string, v: ReactNode) => (
    <div style={{ display: "grid", gridTemplateColumns: "108px 1fr", fontSize: 12, lineHeight: "18px" }}>
      <span style={{ color: ink2 }}>{k}</span><span style={{ color: ink }}>{v}</span>
    </div>
  );
  return (
    <div className={live ? "hr-live" : undefined} style={{ ...font, position: "absolute", left: x, top: y, width: 298, background: "#fff", border: `1px solid ${line}`, borderRadius: 14, boxShadow: "0 1px 3px rgba(16,24,40,.06)", padding: "8px 8px 10px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "2px 2px 6px" }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 500, color: ink }}>{name}</div>
          <div style={{ fontSize: 12, color: ink2 }}>{place}</div>
        </div>
        <span style={{ fontSize: 11, color: ink2, border: `1px solid ${line}`, borderRadius: 99, padding: "2px 8px" }}>just now</span>
      </div>
      <div style={{ border: `1px solid ${line}`, borderRadius: 10, padding: "6px 8px", display: "flex", flexDirection: "column", gap: 3 }}>
        {row("CDL:", "CDL-A · 6 yrs")}
        {row("AI call:", s.call)}
        {s.note && <div style={{ paddingLeft: 108, fontSize: 12, lineHeight: "16px", color: ink2 }}>{s.note}</div>}
        {row("Recruiter:", "Elena Wallace")}
      </div>
      <div style={{ fontSize: 12, color: ink, padding: "8px 2px 4px" }}>{s.steps} of 9 steps</div>
      <div style={{ height: 4, borderRadius: 4, background: "#EEF0F2", margin: "0 2px" }}>
        <div style={{ width: `${(s.steps / 9) * 100}%`, height: 4, borderRadius: 4, background: "#1F7BD1" }} />
      </div>
      <div style={{ fontSize: 12, color: ink2, padding: "8px 2px 0" }}>{s.status}</div>
    </div>
  );
}

const SPOKE = "Spoke with Marcus. Class A CDL, 6 years, wants company driver.";
const MARCUS: CardState[] = [
  { call: "Calling…", steps: 0, status: "Consents not signed yet" },
  { call: "Qualified · 3 min", note: SPOKE, steps: 0, status: "Consents not signed yet" },
  { call: "Qualified · 3 min", note: SPOKE, steps: 2, status: "Consents and application signed on the phone" },
  { call: "Qualified · 3 min", note: SPOKE, steps: 2, status: "Consents and application signed on the phone" },
];
const pushOf = (s: CardState) => (s.note ? 258 : 205); // the mock card's height + gap, for pushing the column down

/** The app's "Eligible again" group above the Lead cards (page px). */
const RE_ENGAGE = { x: 74, y: 517 }; // the Re-engage button's centre
function EligibleAgain({ pressed }: { pressed: boolean }) {
  const btn: CSSProperties = { height: 26, borderRadius: 8, padding: "0 8px", fontSize: 12, display: "inline-flex", alignItems: "center", gap: 2 };
  return (
    <div className="hr-pop" style={{ ...font, position: "absolute", left: 20, top: 344, width: 296, border: `1px dashed #D3D5DA`, borderRadius: 16, padding: 4, background: "#F8F8F8" }}>
      <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 8px 6px", fontSize: 12 }}>
        <b style={{ fontWeight: 600, color: ink }}>Eligible again</b><span style={{ color: ink2 }}>1</span>
      </div>
      <div style={{ background: "#fff", border: `1px solid ${line}`, borderRadius: 20, padding: 8, display: "flex", flexDirection: "column", gap: 6, boxShadow: "0 1px 3px rgba(16,24,40,.06)" }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 500, color: ink }}>Wyatt Brooks</div>
          <div style={{ fontSize: 12, color: ink2 }}>Company driver · Tulsa, Oklahoma</div>
        </div>
        <div style={{ border: `1px solid ${line}`, borderRadius: 12, padding: "6px 8px", fontSize: 12, lineHeight: "17px" }}>
          <div style={{ fontWeight: 500, color: ink }}>MVR</div>
          <div style={{ color: ink2 }}>The conviction dropped off the MVR, eligible again</div>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          <span style={{ ...btn, border: `1px solid ${line}`, color: ink, background: pressed ? "#EEF0F2" : "#fff", transform: pressed ? "scale(.96)" : "none" }}>Re-engage</span>
          <span style={{ ...btn, color: ink2 }}>Snooze <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg></span>
          <span style={{ ...btn, color: ink2 }}>Don&apos;t resurface</span>
        </div>
      </div>
    </div>
  );
}
const GROUP_H = 196;

/** A step row's status on the candidate page flipping to done (page px). */
function StepDone({ y }: { y: number }) {
  return (
    <>
      <div style={{ position: "absolute", left: 28, top: y - 18, width: 36, height: 36, borderRadius: 99, background: "#F2F3F5", display: "grid", placeItems: "center" }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1F7BD1" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5 10 17 19 7" /></svg>
      </div>
      <div style={{ ...font, position: "absolute", left: 78, top: y + 2, width: 280, height: 20, background: "#fff", fontSize: 14.5, lineHeight: "20px", color: "#7B8794" }}>Completed · Nov 26, 2026</div>
      <div style={{ position: "absolute", left: 1040, top: y - 12, width: 90, height: 24, background: "#fff" }} />
      <div style={{ ...font, position: "absolute", left: 1081, top: y - 11, height: 21, padding: "0 7px", border: `1px solid ${line}`, borderRadius: 7, fontSize: 12, lineHeight: "20px", color: "#16A34A" }}>Done</div>
    </>
  );
}
const ROW5 = 456;
const ROW6 = 521;

// ---------------------------------------------------------------- the scene
function Scene({ beat }: { beat: number }) {
  const [k, setK] = useState(0); // loop step within the beat
  const [shot, setShot] = useState<"kanban" | "candidate" | "schedule" | "esign" | "marcus">("kanban");
  const [win, setWin] = useState(0); // "Consents and the application": which Pipeline-tab capture
  const [ph, setPh] = useState<PhoneShot>("c0"); // …and which phone page
  const [signed, setSigned] = useState(false);
  const [cursor, setCursor] = useState<CursorState>("move");
  const [at, setAt] = useState({ x: 1300, y: 900 });
  const [pressed, setPressed] = useState(false);

  const [aiZoom, setAiZoom] = useState(false);
  const [drag, setDrag] = useState(0); // 0 none · 1 grabbed · 2 carried to Applicant
  useEffect(() => {
    setK(0); setPressed(false); setCursor("move"); setSigned(false);
    const timers: ReturnType<typeof setTimeout>[] = [];
    const ids: ReturnType<typeof setInterval>[] = [];
    const after = (ms: number, f: () => void) => timers.push(setTimeout(f, ms));

    if (beat === 0 || beat === 2) { setShot("kanban"); setAt({ x: 1300, y: 900 }); }
    setAiZoom(false);
    if (beat === 1) {
      setShot("marcus");
      // the driver taps through his consents, then his application; the window follows each signature
      const tap = (t: number, to: { x: number; y: number }, done: () => void) => {
        after(t, () => { setCursor("move"); setAt(onPhone(to)); });
        after(t + TRAVEL, () => setCursor("hover"));
        after(t + TRAVEL + 180, () => setCursor("press"));
        after(t + TRAVEL + 320, () => { setCursor("hover"); done(); });
      };
      const run = () => {
        setWin(0); setPh("c0"); setCursor("move"); setAt(PHONE_REST);
        tap(900, TAP.tick, () => setPh("c1"));                                 // document 1 ticked
        after(2700, () => setPh("c2"));                                       // …every document ticked, down at the signature
        tap(3000, TAP.intent, () => setPh("c3"));
        tap(4300, TAP.sign, () => { setPh("c4"); setWin(1); });               // signed → step 1 Done, its row gone
        after(5500, () => { setCursor("move"); setAt(PHONE_REST); });
        after(7600, () => setPh("a0"));                                       // the application link
        tap(7900, TAP.share, () => setPh("a1"));
        tap(9200, TAP.complete, () => setPh("a2"));                           // page 1, filled in
        after(10500, () => { setCursor("move"); setAt(PHONE_REST); });
        after(11300, () => setPh("a3"));
        after(12800, () => setPh("a4"));                                      // Review and sign
        tap(13100, TAP.appIntent, () => setPh("a5"));
        tap(14400, TAP.appSign, () => { setPh("a6"); setWin(2); });           // sent → step 2 Done
        after(15600, () => { setCursor("move"); setAt(PHONE_REST); });
      };
      run();
      ids.push(setInterval(run, 19500));
    }
    if (beat === 2) {
      after(1400, () => setAiZoom(true)); // the board in full first, then onto Lead → Applicant
      // calling → qualified → signed → the recruiter drags the card to Applicant
      const run = () => {
        setK(0); setDrag(0); setCursor("move"); setAt(AI_REST);
        after(1500, () => setK(1));
        after(3000, () => setK(2));
        after(3600, () => setAt(GRAB));
        after(3600 + TRAVEL, () => setCursor("hover"));
        after(3600 + TRAVEL + 200, () => { setCursor("press"); setDrag(1); });            // grab
        after(3600 + TRAVEL + 320, () => { setDrag(2); setAt(DROP); });                   // carry
        after(3600 + TRAVEL + 320 + DRAG_MS, () => { setK(3); setDrag(0); setCursor("hover"); }); // drop
        after(3600 + TRAVEL + 320 + DRAG_MS + 900, () => { setCursor("move"); setAt(AI_REST); });
      };
      run();
      ids.push(setInterval(run, 8200));
    }
    if (beat === 3) {
      setShot("kanban"); setAt({ x: 1300, y: 900 });
      after(60, () => setAt({ x: 1032, y: 362 }));
      after(60 + TRAVEL, () => setCursor("hover"));
      after(60 + TRAVEL + 160, () => setCursor("press"));
      after(60 + TRAVEL + 280, () => { setShot("candidate"); setCursor("hover"); setAt({ x: 1298, y: 628 }); });
      // 0 real · 1 row 5 done · 2 rows 5 and 6 done (hold) → repeat
      let i = 0;
      const loop = () => { i = (i + 1) % 3; setK(i); };
      after(60 + TRAVEL + 1200, () => { loop(); ids.push(setInterval(loop, 1500)); });
    }
    if (beat === 4) { setShot("schedule"); setAt({ x: 1090, y: 224 }); setCursor("hover"); } // just past the address, below its line
    if (beat === 5) {
      setShot("kanban"); setAt(AI_REST);
      after(1400, () => setAiZoom(true)); // the board in full first, then onto the Lead column
      // 0 nothing · 1 group pops up · 2 re-engaged: a fresh card in Lead
      const run = (d: number) => {
        setK(0); setPressed(false); setCursor("move"); setAt(AI_REST);
        after(d + 700, () => setK(1));
        after(d + 2200, () => setAt(RE_ENGAGE));
        after(d + 2200 + TRAVEL, () => setCursor("hover"));
        after(d + 2200 + TRAVEL + 160, () => { setCursor("press"); setPressed(true); });
        after(d + 2200 + TRAVEL + 300, () => { setCursor("hover"); setPressed(false); setK(2); });
        after(d + 2200 + TRAVEL + 900, () => { setCursor("move"); setAt(AI_REST); });
      };
      run(1400);
      ids.push(setInterval(() => run(0), 6400));
    }
    if (beat === 6) {
      setShot("esign"); setAt({ x: 1000, y: 700 });
      // the package as sent → the cursor reads along its row → the driver signs on the phone: Completed
      const run = () => {
        setSigned(false); setCursor("move"); setAt({ x: 1000, y: 700 });
        after(300, () => setAt({ x: 200, y: 520 }));
        after(1500, () => setAt({ x: 470, y: 404 })); // beside the name, the Signed and Status cells in clear view
        after(1500 + TRAVEL, () => setCursor("hover"));
        after(2900, () => setSigned(true));
        after(4300, () => { setCursor("move"); setAt({ x: 230, y: 520 }); });
        after(5600, () => setAt({ x: 760, y: 150 }));
      };
      run();
      ids.push(setInterval(run, 8000));
    }
    return () => { timers.forEach(clearTimeout); ids.forEach(clearInterval); };
  }, [beat]);

  const sched = shot === "schedule";
  const esign = shot === "esign";
  const marcus = beat === 1 && shot === "marcus";
  const viewH = sched ? Math.round(SCHED_H * K) : esign ? ESIGN_H : H;
  const src = marcus ? PIPELINE[0]! : shot === "candidate" ? CANDIDATE : sched ? SCHEDULE : esign ? ESIGN : KANBAN;
  const aiCam = (beat === 2 || beat === 5) && aiZoom && shot === "kanban";
  const cz = esign ? ESIGN_Z : aiCam ? AI_Z : 1; // the camera's zoom, for the cursor
  const ox = aiCam ? AI_ZOOM.x : 0, oy = aiCam ? AI_ZOOM.y : 0;

  let overlay: ReactNode = null;
  if (beat === 2) {
    const s = MARCUS[k]!;
    overlay = k < 3 ? (
      <>
        <Pushed x={18} w={300} dy={pushOf(s)}>{!drag && <LeadCard x={19} y={344} name="Marcus Reed" place="Dallas, Texas" s={s} live />}</Pushed>
        {drag > 0 && (
          <div className={`hr-drag${drag === 2 ? " go" : ""}`} style={{ transitionDuration: `${DRAG_MS}ms` }}>
            <LeadCard x={19} y={344} name="Marcus Reed" place="Dallas, Texas" s={s} />
          </div>
        )}
        <Num x={284} y={306} w={24} h={24} size={12} chip>8</Num>
        <Num x={24} y={152} w={60} h={42} size={28}>16</Num>
      </>
    ) : (
      <>
        <Pushed x={335} w={302} dy={pushOf(s)}><LeadCard x={337} y={344} name="Marcus Reed" place="Dallas, Texas" s={s} /></Pushed>
        <Num x={602} y={306} w={24} h={24} size={12} chip>3</Num>
        <Num x={24} y={152} w={60} h={42} size={28}>16</Num>
      </>
    );
  }
  if (beat === 3 && shot === "candidate" && k > 0) overlay = <><StepDone y={ROW5} />{k > 1 && <StepDone y={ROW6} />}</>;
  if (beat === 5 && k === 1) overlay = <Pushed x={18} w={300} dy={GROUP_H + 8}><EligibleAgain pressed={pressed} /></Pushed>;
  if (beat === 5 && k === 2) overlay = (
    <>
      <Pushed x={18} w={300} dy={205}>
        <LeadCard x={19} y={344} name="Wyatt Brooks" place="Tulsa, Oklahoma" s={{ call: "Calling…", steps: 0, status: "Back in Lead, with fresh steps" }} />
      </Pushed>
      <Num x={284} y={306} w={24} h={24} size={12} chip>8</Num>
      <Num x={24} y={152} w={60} h={42} size={28}>16</Num>
    </>
  );

  return (
    <section className="slide on">
      {beat === 5 && <Hint y={900} size={34} lines={["Every lost lead is another shot at a driver", "They come back into your pipeline on their own"]} />}
      <Marks />
      <div className="score-head">
        <div className="eyebrow"><i className="dash" style={{ background: "var(--hr)" }} />Hiring</div>
        <h2 className="display">Hiring that runs itself</h2>
        <div className="steps">
          {STEPS.map((s, i) => <div key={s} className={beat === i ? "on" : ""}>{s}</div>)}
        </div>
      </div>
      <div className="bk-stack">
        {beat === 0 && SOURCES.map((a, i) => (
          <div key={a.key} className="bk-any" style={{ whiteSpace: "nowrap", left: a.x, top: a.y, animationDelay: `${-i * 1.3}s` }}>
            <span className="bk-any-logo hr-ico">{a.icon}</span>{a.label}
          </div>
        ))}
        {beat === 0 && <div className="hr-phone"><FigmaPhone screen={APPLY} width={240} alt="Apply on the phone" padTop={36} /></div>}
        <div className="bk-win">
          <Browser width={W} height={viewH}>
            <div className="bk-view" style={{ height: viewH }}>
              <div className="bk-cam" style={esign ? { transform: `scale(${ESIGN_Z})` } : marcus ? { transform: `scale(${MARCUS_Z})` } : aiCam ? { transform: `translate(${-AI_ZOOM.x * K * AI_Z}px, ${-AI_ZOOM.y * K * AI_Z}px) scale(${AI_Z})` } : undefined}>
                <img src={src} alt="" />
                {/* the same page with the package signed: an instant swap, as the app's realtime refresh does */}
                {esign && <img src={ESIGN_SIGNED} alt="" style={{ position: "absolute", left: 0, top: 0, opacity: signed ? 1 : 0 }} />}
                {/* the Pipeline tab after each signature, swapped in at once (the app's realtime refresh) */}
                {marcus && PIPELINE.slice(1).map((m, i) => <img key={m} src={m} alt="" style={{ position: "absolute", left: 0, top: 0, opacity: win === i + 1 ? 1 : 0 }} />)}
                {overlay && <div className="cs-overlay" style={{ transform: `scale(${K})` }}>{overlay}</div>}
              </div>
            </div>
          </Browser>
        </div>
        {beat === 1 && (
          <>
            <div className="hr-sign-phone" style={{ left: PHONE.x, top: PHONE.y }}><FigmaPhone screen={PH[ph]} width={PHONE.w} alt="The driver signs on the phone" padTop={PAD_TOP} /></div>
            <div className="bk-cursor">
              {/* the cursor lives in stack px here (the phone is outside the window); bk-cursor sits 46 px down */}
              <DeckCursor x={at.x} y={at.y - 46} state={cursor} moveMs={TRAVEL} />
            </div>
          </>
        )}
        {beat >= 2 && (
          <div className="bk-cursor">
            <DeckCursor x={(at.x - ox) * K * cz} y={(at.y - oy) * K * cz} state={cursor} moveMs={drag === 2 ? DRAG_MS : TRAVEL} />
          </div>
        )}
      </div>
    </section>
  );
}

export const HIRING: SlideDef[] = [{
  id: "s13-hiring", section: "hiring", title: "Hiring that runs itself", beats: 7,
  notes: [
    "Hiring. Every lead, from every job board and from your own apply link, lands in one pipeline. The driver applies on the phone in about a minute. No app, no login.",
    "Every consent and the full DOT application, signed on the driver's phone: e-sign consent, the background check disclosure, PSP, MVR, the Clearinghouse limited query, the release from each previous employer, the drug and alcohol policy, then the 16-page application. Each signature lands on the candidate right away; the step turns Done, the reminder goes. No paper, no chasing. (The pages are the app's; the data is a mock.)",
    "Nobody types the lead in. The AI calls the driver within minutes, writes down what they said, and sends the consents and the DOT application to the phone. The card moves forward by itself.",
    "Open any candidate: the checks tick off by themselves, with the AI call's summary and recording right here. Your recruiter only works on what's waiting on them.",
    "Orientation and road test go on one schedule, with the yard, the instructor and the time, and from there the driver goes straight to dispatch.",
    "And nobody is lost: a driver you turned down or who went quiet comes back on their own the day they're eligible again, say when a conviction drops off the MVR, and one click re-engages them. (The reason line is a mock; the group and buttons are the app's.)",
    "And the paperwork signs itself: the new-hire package goes to the driver's phone, they sign all five documents in minutes, and it lands here as Completed, signed copies filed, nobody chasing paper. (The packages are mock data; the page is the app's.)",
  ],
  render: ({ beat }) => <Scene beat={beat} />,
}];
