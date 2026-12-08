"use client";
/**
 * Trailer management (beta) — Fleet's last block, one loop that plays by itself:
 *   the trailers list (where every trailer is) → the hourly monitor's task on Dispatch's board →
 *   the driver picks the trailer up and photographs it all around (phone) → the photos land in the
 *   trailer's history → the task closes itself (a pickup closes the trailer's open monitor card).
 *
 * The web screens are the app's own pages (rooler_apps feat/trailer-management, features/trailers,
 * features/task-board) rendered on hand-written fixtures in .recorder/deck-sync and captured by
 * .recorder/deck-sync/.recorder/cap-trailers.mjs → public/shots/trailers/ (1600×1086 page px, 2x).
 * The phone is built here in the style of the driver app's PTI step (public/figma/pti-phone-step.png):
 * the drop/pickup screens are not designed yet. Photos: real, plates and numbers blurred, EXIF stripped.
 * What creates tasks (checked with the backend): only the monitor — dwell, unknown whereabouts, a customer
 * trailer due back. Photos are evidence only; nothing reviews them.
 */
import { useEffect, useState } from "react";
import { DeckCursor, type CursorState } from "@/deck/ui/cursor";
import { PHONE_FRAME } from "@/deck/ui/figma-phone";
import { Hint } from "@/deck/ui/hint";
import { Browser, img } from "./kit";

const W = 1164;
const H = 790;
const K = W / 1600; // page px → window px
const TRAVEL = 650;

const SHOT = {
  list: img("/shots/trailers/list.png"),
  boardBefore: img("/shots/trailers/board-before.png"),
  history: img("/shots/trailers/history.png"),
  detail: img("/shots/trailers/detail-after.png"),
  boardAfter: img("/shots/trailers/board-after.png"),
};
type Shot = keyof typeof SHOT;
const PICK = [1, 2, 3, 4, 5, 6].map((n) => img(`/trailer-photos/pick-${n}.jpg`));
const SIDES = ["Front", "Left side", "Landing gear", "Tires", "Right side", "Inside"];

type Rect = { x: number; y: number; w: number };
type Pt = { x: number; y: number };
const LIST_CAM: Rect = { x: 0, y: 150, w: 1000 };
const BOARD_CAM: Rect = { x: 0, y: 200, w: 760 };
const HIST_CAM: Rect = { x: 0, y: 290, w: 1040 };
const TRACK_CAM: Rect = { x: 0, y: 286, w: 820 }; // Location & tracking: the trail on the map
const DONE_CAM: Rect = { x: 300, y: 200, w: 960 };
const DROPPED: Pt = { x: 318, y: 246 }; // 5310's "Dropped" pill
const CARD: Pt = { x: 200, y: 300 }; // the 5310 task card
const CARD_BOX = { x: 22, y: 265, w: 288, h: 144 };
const DONE_BOX = { x: 638, y: 265, w: 288, h: 144 };
const REST: Pt = { x: 1300, y: 900 };

const STEPS = [
  "Every trailer, located — even at a customer",
  "Sat too long? The monitor opens a task",
  "The driver picks it up, photos all around",
  "The photos land in the trailer's history",
  "And the task closes itself",
];

type Phase = { step: number; shot: Shot; cam: Rect | null; away?: boolean; phone?: "job" | "walk" | "done" | null; shots?: number; press?: boolean };

// ------------------------------------------------------------------ the driver's phone (390 pt wide screen)
const FW = 451.48, FH = 920.69;
const SCR = { x: 21.69, y: 19.52, w: 407.73, h: 882.37 };
const PT_W = 390;
const ink = "#1F2024", sub = "#6F9590", blue = "#4A90E2";
const card = { background: "#fff", borderRadius: 24, padding: "16px 16px 18px", margin: "0 16px 12px" } as const;

function PhoneScreen({ phone, shots, press }: { phone: "job" | "walk" | "done"; shots: number; press?: boolean }) {
  const ready = shots >= 6;
  const button = (label: string, on: boolean) => (
    <div style={{ position: "absolute", left: 20, right: 20, bottom: 34, height: 54, borderRadius: 27, background: on ? blue : "#C9D3DE", color: "#fff", fontSize: 18, fontWeight: 500, display: "grid", placeItems: "center", transform: press ? "scale(.96)" : "none", filter: press ? "brightness(.9)" : "none", transition: "transform .15s, filter .15s, background .4s" }}>{label}</div>
  );
  return (
    <div style={{ position: "absolute", inset: 0, background: "#F1F1F1", fontFamily: "var(--font-inter), Inter, system-ui, sans-serif", color: ink }}>
      <div style={{ height: 54, display: "flex", alignItems: "center", padding: "0 30px", fontSize: 16, fontWeight: 600 }}>9:41</div>
      <div style={{ padding: "10px 22px 0", fontSize: 26, lineHeight: "26px", color: ink }}>‹</div>
      {phone === "job" && (
        <div key="job" className="tr-scr">
          <div style={{ padding: "10px 22px 4px", fontSize: 29, fontWeight: 600, lineHeight: 1.15 }}>Pick up trailer 5310</div>
          <div style={{ padding: "0 22px 18px", fontSize: 16, color: sub }}>Acme yard · Dallas, TX · Required</div>
          <div style={card}>
            <div style={{ fontSize: 17, fontWeight: 600, marginBottom: 8 }}>From Dispatch</div>
            <div style={{ border: "1px solid #E4E6EA", borderRadius: 14, padding: "10px 12px", fontSize: 15, lineHeight: 1.4 }}>
              Trailer 5310 has sat 3 days at the yard. Hook it to your truck 2578.
              <div style={{ color: "#5F6670", fontSize: 14, marginTop: 4 }}>Dropped empty Dec 5</div>
            </div>
          </div>
          <div style={card}>
            <div style={{ fontSize: 17, fontWeight: 600, marginBottom: 6 }}>Walkaround</div>
            <div style={{ fontSize: 15, color: "#5F6670", lineHeight: 1.4 }}>6 photos: front, both sides, landing gear, tires and inside</div>
          </div>
          {button("Start walkaround", true)}
        </div>
      )}
      {phone === "walk" && (
        <div key="walk" className="tr-scr">
          <div style={{ padding: "10px 22px 4px", fontSize: 29, fontWeight: 600, lineHeight: 1.15 }}>Walkaround</div>
          <div style={{ padding: "0 22px 18px", fontSize: 16, color: sub }}>Trailer 5310 · Required</div>
          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
              <span style={{ fontSize: 17, fontWeight: 600 }}>Photos</span>
              <span style={{ fontSize: 15, color: "#5F6670" }}>{Math.min(shots, 6)}/6</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              {SIDES.map((s, i) => (
                <div key={s}>
                  <div style={{ position: "relative", aspectRatio: "1", borderRadius: 12, overflow: "hidden", border: i < shots ? "none" : "1.5px dashed #D3D5DA", display: "grid", placeItems: "center", color: "#9AA0A8", fontSize: 24, fontWeight: 300 }}>
                    {i < shots ? (
                      <>
                        <img className="tr-snap" src={PICK[i]} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                        <i className="tr-tick">✓</i>
                      </>
                    ) : i === shots ? <span className="tr-cam" /> : "+"}
                  </div>
                  <div style={{ fontSize: 12, color: i < shots ? ink : "#9AA0A8", textAlign: "center", marginTop: 5 }}>{s}</div>
                </div>
              ))}
            </div>
          </div>
          {button("Confirm pickup", ready)}
        </div>
      )}
      {phone === "done" && (
        <div key="done" className="tr-scr" style={{ position: "absolute", inset: "120px 0 0", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", padding: "90px 28px 0" }}>
          <div className="tr-ok">✓</div>
          <div style={{ fontSize: 25, fontWeight: 600, marginTop: 22, lineHeight: 1.2 }}>Trailer 5310 hooked<br />to truck 2578</div>
          <div style={{ fontSize: 16, color: "#5F6670", marginTop: 12, lineHeight: 1.45 }}>6 photos saved to the trailer&apos;s history</div>
        </div>
      )}
    </div>
  );
}

function Phone({ phone, shots, press, width }: { phone: "job" | "walk" | "done"; shots: number; press?: boolean; width: number }) {
  const k = width / FW;
  const scrW = SCR.w * k;
  const s = scrW / PT_W;
  return (
    <div className="fphone" style={{ width, aspectRatio: `${FW} / ${FH}` }}>
      <img className="fphone-frame" src={PHONE_FRAME} alt="" />
      <div style={{ position: "absolute", left: SCR.x * k, top: SCR.y * k, width: scrW, height: SCR.h * k, overflow: "hidden", borderRadius: "13.6% / 6.28%" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: PT_W, height: (SCR.h * k) / s, transform: `scale(${s})`, transformOrigin: "0 0" }}>
          <PhoneScreen phone={phone} shots={shots} press={press} />
        </div>
      </div>
      <i className="fphone-island" style={{ left: `${(162 / FW) * 100}%`, top: `${(31 / FH) * 100}%`, width: `${(128 / FW) * 100}%`, height: `${(37 / FH) * 100}%` }} />
    </div>
  );
}

// ------------------------------------------------------------------ the loop
const LOOP = 36000;
/** The trailer loop as Fleet's last block (beta): the window, the phone and the hint — the slide around it is Fleet's. */
export function TrailerStage() {
  const [ph, setPh] = useState<Phase>({ step: 0, shot: "list", cam: null });
  const [at, setAt] = useState<Pt>(REST);
  const [cursor, setCursor] = useState<CursorState>("move");
  const [glow, setGlow] = useState<"card" | "done" | null>(null);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    const run = () => {
      setPh({ step: 0, shot: "list", cam: null }); setGlow(null); setCursor("move"); setAt(REST);
      // 1 · the list, then onto the Whereabouts column and 5310 "Dropped"
      after(1300, () => setPh({ step: 0, shot: "list", cam: LIST_CAM }));
      after(2100, () => setAt(DROPPED));
      after(2100 + TRAVEL, () => setCursor("hover"));
      // 2 · Dispatch's board: the monitor's card for 5310
      after(4800, () => { setCursor("move"); setAt(REST); setPh({ step: 1, shot: "boardBefore", cam: null }); });
      after(5900, () => setPh({ step: 1, shot: "boardBefore", cam: BOARD_CAM }));
      after(6700, () => { setGlow("card"); setAt(CARD); });
      after(6700 + TRAVEL, () => setCursor("hover"));
      // 3 · the window steps back; the driver's phone: the job → walkaround, a photo a side → confirm
      after(9600, () => { setGlow(null); setCursor("move"); setPh({ step: 2, shot: "boardBefore", cam: BOARD_CAM, away: true, phone: "job" }); });
      after(11600, () => setPh((p) => ({ ...p, press: true })));
      after(11800, () => setPh((p) => ({ ...p, press: false, phone: "walk", shots: 0 })));
      for (let i = 1; i <= 6; i++) after(12400 + i * 800, () => setPh((p) => ({ ...p, shots: i })));
      after(18000, () => setPh((p) => ({ ...p, press: true })));
      after(18200, () => setPh((p) => ({ ...p, press: false, phone: "done" })));
      // 4 · back on the web: the trailer's history, the pickup with its photos
      after(20200, () => setPh({ step: 3, shot: "history", cam: HIST_CAM, phone: null }));
      // 5 · inside the trailer: the page in full, then the map — its trail from every drop, pickup and GPS point
      after(24400, () => setPh({ step: 3, shot: "detail", cam: null }));
      after(25600, () => setPh({ step: 3, shot: "detail", cam: TRACK_CAM }));
      // 6 · the board again: 5310's card is Done
      after(30200, () => setPh({ step: 4, shot: "boardAfter", cam: null }));
      after(31300, () => { setPh({ step: 4, shot: "boardAfter", cam: DONE_CAM }); setGlow("done"); });
    };
    run();
    const id = setInterval(run, LOOP);
    return () => { timers.forEach(clearTimeout); clearInterval(id); };
  }, []);

  const cam = ph.cam;
  const z = cam ? 1600 / cam.w : 1;
  const camStyle = cam ? `translate(${-cam.x * K * z}px, ${-cam.y * K * z}px) scale(${z})` : "none";
  const box = glow === "card" ? CARD_BOX : glow === "done" ? DONE_BOX : null;
  const away = !!ph.away;
  const showCursor = !away && ph.step < 3;

  return (
    <>
      <Hint y={900} size={34} lines={["No lost trailers, no late fees", "Every trailer tracked — even the ones left at a customer"]} />
      <div className="score-window" style={{ transform: away ? "translateY(24px) scale(.96)" : "none", opacity: away ? 0 : 1, filter: away ? "blur(8px)" : "none", transition: "opacity 1.1s ease, transform 1.4s cubic-bezier(.22,1,.36,1), filter 1.1s ease" }}>
        <Browser width={W} height={H}>
          <div className="bk-view">
            <div className="bk-cam" style={{ transform: camStyle, transitionDuration: "1.1s" }}>
              {(Object.keys(SHOT) as Shot[]).map((k) => (
                <img key={k} src={SHOT[k]} alt="" style={{ position: "absolute", left: 0, top: 0, width: W, maxWidth: "none", opacity: k === ph.shot ? 1 : 0, transition: "opacity .9s" }} />
              ))}
              {box && <div key={glow} className="tr-live" style={{ left: box.x * K, top: box.y * K, width: box.w * K, height: box.h * K }} />}
              <div style={{ position: "absolute", inset: 0, opacity: showCursor ? 1 : 0, transition: "opacity .3s" }}>
                <DeckCursor x={at.x * K} y={at.y * K} state={cursor} moveMs={TRAVEL} height={92 / z} />
              </div>
            </div>
          </div>
        </Browser>
      </div>
      <div className={`tr-phone${ph.phone ? " on" : ""}`}>
        {ph.phone && <Phone phone={ph.phone} shots={ph.shots ?? 0} press={ph.press} width={384} />}
      </div>
    </>
  );
}
