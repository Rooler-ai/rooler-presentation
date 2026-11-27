"use client";
/**
 * Riley in the owner app: a new chat, one request in plain words, Riley keeps
 * its own task list and ticks it off, stops for approval before it changes
 * anything, then reports back. Screens from the Rooler-AI Figma, "Screen for
 * Motion Designer" (Chats 6753:86412 and the "Monday operations review" chat
 * 6753:86487), duplicated as "Riley · … (deck)" frames: fictional company
 * (Northline Freight), states per beat, and the app's approval card
 * (pending-action-bar.tsx — "Rooler wants to … Do you approve this action?",
 * Reject / Accept) docked over the composer. Screen only; the deck's phone
 * frame goes around it.
 */
import { useEffect, useState } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { DeckCursor, type CursorState } from "@/deck/ui/cursor";
import { FigmaPhone } from "@/deck/ui/figma-phone";
import { RileyBadge } from "@/shared/ui/icons/riley-logo";
import { img, Marks } from "./kit";

const SCREENS = {
  chats: img("/figma/riley-chats.png"),
  empty: img("/figma/riley-new.png"),
  typed: img("/figma/riley-typed.png"),
  tasks2: img("/figma/riley-tasks-2.png"),
  tasks4: img("/figma/riley-tasks-4.png"),
  approve: img("/figma/riley-approve.png"),
  done: img("/figma/riley-done.png"),
};
type Screen = keyof typeof SCREENS;

// The phone: FigmaPhone geometry (frame 451.48×920.69, screen 407.73 wide at 21.69, 19.52), screens 390×844 pt.
const PH = 940;
const PW = (PH * 451.48) / 920.69;
const K = (PW * (407.73 / 451.48)) / 390; // screen pt → phone px
const OX = (PW * 21.69) / 451.48;
const OY = (PH * 19.52) / 920.69;
const STAGE = { left: 580, width: 1260 };
const PHONE = { x: (STAGE.width - PW) / 2, y: (1080 - PH) / 2 };

type Pt = { x: number; y: number };
// tap targets, screen pt
const NEW_CHAT: Pt = { x: 356, y: 90 }; // Chats → the edit button
const COMPOSER: Pt = { x: 190, y: 742 }; // the message field
const SEND: Pt = { x: 353, y: 790 }; // the composer's blue button
const ACCEPT: Pt = { x: 350, y: 685 }; // the approval card's Accept — its lower-right part, so the label shows
// camera: scale around a point (screen pt)
type Cam = { at: Pt; z: number } | null;
const CAM_TYPED: Cam = { at: { x: 195, y: 750 }, z: 1.4 };
const CAM_TASKS: Cam = { at: { x: 195, y: 430 }, z: 1.5 };
const CAM_APPROVE: Cam = { at: { x: 195, y: 600 }, z: 1.5 };
const CAM_DONE: Cam = { at: { x: 195, y: 620 }, z: 1.35 };

const toPhone = (p: Pt): Pt => ({ x: OX + p.x * K, y: OY + p.y * K });
/** A screen point as seen on the stage, through the camera. */
function onStage(p: Pt, cam: Cam): Pt {
  const q = toPhone(p);
  if (!cam) return { x: PHONE.x + q.x, y: PHONE.y + q.y };
  const o = toPhone(cam.at);
  return { x: PHONE.x + o.x + (q.x - o.x) * cam.z, y: PHONE.y + o.y + (q.y - o.y) * cam.z };
}

const TRAVEL = 650;
type Timers = ReturnType<typeof setTimeout>[];

const STEPS = [
  "Start a new chat",
  "Ask in plain words",
  "Riley keeps the task list",
  "Nothing changes without your OK",
  "Done — and reported back",
];

/** beat 0: Chats → new chat · 1: the request typed and sent · 2: the task list ticking (loops) · 3: the approval card · 4: Accept → done. */
function Scene({ beat }: { beat: number }) {
  const [screen, setScreen] = useState<Screen>("chats");
  const [cam, setCam] = useState<Cam>(null);
  const [cursor, setCursor] = useState<CursorState>("move");
  const [at, setAt] = useState<Pt>({ x: 1100, y: 1000 });
  const [cursorOn, setCursorOn] = useState(false);

  useEffect(() => {
    const timers: Timers = [];
    const later = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    /** move to p (through camera c), hover, press, release → done */
    const tap = (t0: number, p: Pt, c: Cam, done: () => void) => {
      later(t0, () => { setCursorOn(true); setCursor("move"); setAt(onStage(p, c)); });
      later(t0 + TRAVEL, () => setCursor("hover"));
      later(t0 + TRAVEL + 180, () => setCursor("press"));
      later(t0 + TRAVEL + 380, () => { setCursor("hover"); done(); });
    };
    let loop: ReturnType<typeof setInterval> | undefined;
    setCursor("move");
    setCursorOn(false);

    if (beat === 0) {
      setScreen("chats"); setCam(null); setAt({ x: PHONE.x + PW * 0.55, y: PHONE.y + PH * 0.62 });
      tap(700, NEW_CHAT, null, () => setScreen("empty"));
      later(700 + TRAVEL + 1100, () => setCursorOn(false));
    } else if (beat === 1) {
      setScreen("empty"); setCam(null); setAt(onStage(NEW_CHAT, null));
      // tap the field → the request is in; a light zoom to read it, then Send
      tap(400, COMPOSER, null, () => {
        setScreen("typed"); setCursorOn(false);
        setCam(CAM_TYPED); setAt(onStage(COMPOSER, CAM_TYPED));
      });
      tap(400 + TRAVEL + 380 + 2200, SEND, CAM_TYPED, () => {
        setScreen("tasks2");
        later(250, () => { setCursorOn(false); setCam(null); });
      });
    } else if (beat === 2) {
      setScreen("tasks2"); setCam(null);
      later(500, () => setCam(CAM_TASKS));
      const run = () => {
        setScreen("tasks2");
        later(1800, () => setScreen("tasks4"));
      };
      later(500, run);
      later(500, () => { loop = setInterval(run, 4400); });
    } else if (beat === 3) {
      setScreen("approve"); setCam(CAM_APPROVE);
      setAt(onStage({ x: 220, y: 560 }, CAM_APPROVE));
      later(900, () => { setCursorOn(true); setCursor("move"); setAt(onStage(ACCEPT, CAM_APPROVE)); });
      later(900 + TRAVEL, () => setCursor("hover"));
    } else {
      setScreen("approve"); setCam(CAM_APPROVE);
      setAt(onStage(ACCEPT, CAM_APPROVE)); setCursorOn(true); setCursor("hover");
      later(500, () => setCursor("press"));
      later(700, () => { setCursor("hover"); setScreen("done"); setCam(CAM_DONE); });
      later(900, () => setCursorOn(false));
    }
    return () => { timers.forEach(clearTimeout); if (loop) clearInterval(loop); };
  }, [beat]);

  const origin = cam ? toPhone(cam.at) : { x: PW / 2, y: PH / 2 };

  return (
    <section className="slide on">
      <Marks />
      <div className="score-head">
        <div className="eyebrow" style={{ display: "flex", alignItems: "center" }}>
          <i className="dash" style={{ background: "var(--hr)" }} />
          Riley · AI
        </div>
        <h2 className="display">Ask Riley. It does the work — with your OK.</h2>
        <div className="steps">
          {STEPS.map((s, i) => <div key={s} className={beat === i ? "on" : ""}>{s}</div>)}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 4, fontSize: 19, color: "var(--text-2)" }}>
          <RileyBadge style={{ width: 30, height: 30, borderRadius: 8 }} />
          In the owner app
        </div>
      </div>
      <div style={{ position: "absolute", left: STAGE.left, top: 0, width: STAGE.width, height: 1080 }}>
        <div
          style={{
            position: "absolute", left: PHONE.x, top: PHONE.y, width: PW, height: PH,
            transformOrigin: `${origin.x}px ${origin.y}px`,
            transform: cam ? `scale(${cam.z})` : "none",
            transition: "transform .7s cubic-bezier(.22,1,.36,1)",
          }}
        >
          <FigmaPhone screen={SCREENS[screen]} width={PW} alt="Owner app — Riley chat" />
        </div>
        {cursorOn && <DeckCursor x={at.x} y={at.y} state={cursor} moveMs={TRAVEL} />}
      </div>
    </section>
  );
}

export const RILEY: SlideDef = {
  id: "riley", section: "ai", title: "Ask Riley", beats: STEPS.length,
  notes: [
    "In the owner app, Riley is one tap away — start a new chat right from your phone.",
    "Ask in plain words, the way you'd ask your ops manager: run my Monday review, make a task list, ask me before you change anything.",
    "Riley plans the work as a task list and ticks each step off as it goes, so you always see where it is.",
    "And nothing changes without you — before it creates a single task, Riley stops and asks you to accept or reject.",
    "One tap on Accept and it's done: the late loads, missing PODs and compliance items found, the workbook attached, the tasks on the board.",
  ],
  render: ({ beat }) => <Scene beat={beat} />,
};
