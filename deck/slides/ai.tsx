"use client";
/**
 * Riley · AI — run the company from anywhere. One slide, four beats:
 * 0 · Riley in Telegram and in the web app, side by side, with the app's "hanging icons"
 *     MCP card small above them (deck/ui/hanging-ai.tsx): any chatbot works too.
 * 1 · the owner app's numbers, one phone tapping through itself: Home (net profit,
 *     gross, expenses) → the Expenses sheet → Insights (out-of-service rates).
 *     Figma Rooler-AI "Screen for Motion Designer": Home 6753:85948 (as the copy
 *     "Home (deck)" 8144:98513, the P&L's driver names in the deck's cast),
 *     Expenses 6 6753:85662, Insights 6790:88797 → public/figma/owner-*.png.
 * 2 · Riley in the owner app, live HTML in the phone (deck/ui/riley-chat.tsx): the request
 *     types in, Send, Riley thinks, the seven tasks tick off one by one, the approval card
 *     slides in, Accept, the summary. Look and text from the "Riley · … (deck)" frames
 *     (7879:96362…, public/figma/riley-*.png).
 * 3 · or just talk to Riley: the cursor taps the glowing orb in the tab bar, voice mode opens,
 *     the spoken question comes in word by word, "Speaking…", Riley's reply line by line.
 *     Figma 8056:18604 / 8056:19107 as "(deck)" copies → public/figma/voice-*.png.
 * Owner screens are screens only; the deck's phone frame goes around them.
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { DeckCursor, type CursorState } from "@/deck/ui/cursor";
import { FigmaPhone, PHONE_FRAME } from "@/deck/ui/figma-phone";
import { HangingAI } from "@/deck/ui/hanging-ai";
import { RC_STATUS, RileyChat, type RileyChatState } from "@/deck/ui/riley-chat";
import { TgChat } from "@/deck/ui/tg-chat";
import { CheckCheck } from "lucide-react";
import { RileyBadge } from "@/shared/ui/icons/riley-logo";
import { Browser, img, Marks, P } from "./kit";

const OWNER = {
  home: img("/figma/owner-home.png"),
  expenses: img("/figma/owner-expenses.png"),
  insights: img("/figma/owner-insights.png"),
};
img(RC_STATUS); // the live chat's status bar

// ------------------------------------------------------------------ the phone (FigmaPhone geometry, screens 390×844 pt)
const PH = 900;
const PW = (PH * 451.48) / 920.69;
const K = (PW * (407.73 / 451.48)) / 390; // screen pt → phone px
const OX = (PW * 21.69) / 451.48;
const OY = (PH * 19.52) / 920.69;
const STAGE_LEFT = 600; // .ai-stage
const PHONE = { x: 260, y: (1080 - PH) / 2 }; // in the stage

type Pt = { x: number; y: number };
type Cam = { at: Pt; z: number } | null;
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

/** The timers and the cursor walk shared by both phone sequences. */
function usePhone(initial: string) {
  const [screen, setScreen] = useState(initial);
  const [cam, setCam] = useState<Cam>(null);
  const [cursor, setCursor] = useState<CursorState>("move");
  const [at, setAt] = useState<Pt>({ x: PHONE.x + PW * 0.8, y: PHONE.y + PH * 0.9 });
  const [cursorOn, setCursorOn] = useState(false);
  const make = (timers: Timers) => {
    const later = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    /** move to p (through camera c), hover, press, release → done */
    const tap = (t0: number, p: Pt, c: Cam, done: () => void) => {
      later(t0, () => { setCursorOn(true); setCursor("move"); setAt(onStage(p, c)); });
      later(t0 + TRAVEL, () => setCursor("hover"));
      later(t0 + TRAVEL + 180, () => setCursor("press"));
      later(t0 + TRAVEL + 380, () => { setCursor("hover"); done(); });
    };
    return { later, tap };
  };
  return { screen, setScreen, cam, setCam, cursor, at, setAt, cursorOn, setCursorOn, make };
}

function Phone({ src, cam, alt, cursor, children }: { src?: string; cam: Cam; alt?: string; cursor: { on: boolean; at: Pt; state: CursorState }; children?: ReactNode }) {
  const origin = cam ? toPhone(cam.at) : { x: PW / 2, y: PH / 2 };
  return (
    <div className="ai-stage">
      <div className="ai-phone" style={{ left: PHONE.x, top: PHONE.y, width: PW, height: PH, transformOrigin: `${origin.x}px ${origin.y}px`, transform: cam ? `scale(${cam.z})` : "none" }}>
        {children ?? <FigmaPhone screen={src!} width={PW} alt={alt} />}
      </div>
      {cursor.on && <DeckCursor x={cursor.at.x} y={cursor.at.y} state={cursor.state} moveMs={TRAVEL} />}
    </div>
  );
}


// ------------------------------------------------------------------ beat 0: anywhere
// One scene: the web app's Riley page comes into view (the real assistant page, page-assistant,
// scripts/capture-pages.mjs), steps back, Riley in Telegram (deck/ui/tg-chat.tsx) comes in on top
// and works the board; then both go light and the app's hanging-icons MCP card drops in: any
// chatbot works too.
const WEB = P("assistant");
const CROP = { x: 300, y: 160, w: 1000, h: 700 }; // the page's centre: the R, "What help do you need?", the box, Needs attention
const WEB_W = 1000;
const WEB_H = 700;
const WEB_POS = { left: 1232 - WEB_W / 2, top: (1080 - WEB_H - 46) / 2 };
const TG_ASK = "Riley, which trucks are running late today?";
const TG_ASK2 = "Send the broker an update for 4438";
const TS = 3400; // Telegram's exchange starts
const T = {
  webIn: 100, back: 2500, tgIn: 2700,
  type: TS, sent: TS + 2200, think: TS + 2700, reply: TS + 4100, type2: TS + 5400, sent2: TS + 7200, think2: TS + 7700, reply2: TS + 8900,
  dim: TS + 10600, drop: TS + 11000, end: TS + 11000 + 1800 + 2600,
};
const HAI_K = 1.8;

function Anywhere() {
  const [t, setT] = useState(0);
  const [round, setRound] = useState(0);
  const [n1, setN1] = useState(0);
  const [n2, setN2] = useState(0);
  useEffect(() => {
    const marks = Object.values(T).filter((m) => m !== T.end);
    const timers = marks.map((m) => setTimeout(() => setT(m), m));
    setN1(0); setN2(0);
    const type = (text: string, t0: number, ms: number, set: (n: number) => void) => {
      for (let i = 1; i <= text.length; i++) timers.push(setTimeout(() => set(i), t0 + (i * ms) / text.length));
    };
    type(TG_ASK, T.type, 1900, setN1);
    type(TG_ASK2, T.type2, 1500, setN2);
    timers.push(setTimeout(() => { setT(0); setRound((r) => r + 1); }, T.end));
    return () => timers.forEach(clearTimeout);
  }, [round]);

  const draft = t >= T.type && t < T.sent ? TG_ASK.slice(0, n1) : t >= T.type2 && t < T.sent2 ? TG_ASK2.slice(0, n2) : "";
  const webState = t < T.webIn ? " off" : t >= T.back ? " back" : "";
  const dim = t >= T.dim ? " dim" : "";
  const riley = (body: ReactNode) => (
    <div className="tg-row tg-in">
      <span className="tg-av riley"><RileyBadge className="rl-badge" /></span>
      <div className="rl-m in tail riley-msg"><em>Riley</em>{body}</div>
    </div>
  );
  return (
    <div className="ai-any" key={round}>
      <div className={`ai-web${webState}${dim}`} style={WEB_POS}>
        <Browser width={WEB_W} height={WEB_H}>
          <div style={{ position: "relative", width: WEB_W, height: WEB_H, overflow: "hidden", background: "#fff" }}>
            <img src={WEB} alt="Rooler web app — Riley" style={{ position: "absolute", left: -CROP.x * (WEB_W / CROP.w), top: -CROP.y * (WEB_W / CROP.w), width: 1600 * (WEB_W / CROP.w), maxWidth: "none" }} />
          </div>
        </Browser>
      </div>
      <div className={`ai-tg${t >= T.tgIn ? " on" : ""}${dim}`}>
        <TgChat title="Acme Dispatch" members="5 members, 4 online" height={800} large draft={draft}>
          {t >= T.sent && <div className="rl-m out tg-in"><p>{TG_ASK}</p><time>14:02 <CheckCheck /></time></div>}
          {t >= T.think && riley(t >= T.reply ? (
            <p>3 loads are running late:<br />4438 · Ivan Powell · +2h 10m, ETA 4:40 PM<br />8812 · Liam Morales · +1h 25m, ETA 6:15 PM<br />4561 · Priya Ellis · +45m, ETA 3:05 PM<time>14:02</time></p>
          ) : <p className="rl-typing">Checking the board…</p>)}
          {t >= T.sent2 && <div className="rl-m out tg-in"><p>{TG_ASK2}</p><time>14:03 <CheckCheck /></time></div>}
          {t >= T.think2 && riley(t >= T.reply2 ? (
            <p>Sent to CH Robinson: load 4438 is running 2h 10m late, new ETA 4:40 PM ✅<time>14:03</time></p>
          ) : <p className="rl-typing">Writing to the broker…</p>)}
        </TgChat>
      </div>
      {/* any chatbot: the app's MCP card drops in from the top edge, in front of the scene */}
      {t >= T.drop && <HangingAI scale={HAI_K} drop={110} className="ai-hang ai-drop" style={{ left: 1232 - (407 * HAI_K) / 2 }} />}
      {/* MCP means nothing to most carriers: say it in words under the icons */}
      {t >= T.drop && (
        <div className="ai-anywhere">Use Rooler on the web, in Telegram — <br />or connect it to any chatbot you like.</div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ beat 1: the owner app's numbers
const EXP_CARD: Pt = { x: 283, y: 304 }; // Home → the Expenses tile
const SHEET_X: Pt = { x: 362, y: 190 }; // the Expenses sheet's close
const TAB_INSIGHTS: Pt = { x: 124, y: 806 };
const TAB_HOME: Pt = { x: 55, y: 806 };
const CAM_PROFIT: Cam = { at: { x: 195, y: 250 }, z: 1.45 }; // net profit, gross, expenses
const CAM_EXP: Cam = { at: { x: 195, y: 520 }, z: 1.3 }; // where the money goes
const CAM_OOS: Cam = { at: { x: 195, y: 420 }, z: 1.4 }; // out-of-service rates vs national

function Numbers() {
  const p = usePhone("home");
  useEffect(() => {
    const timers: Timers = [];
    const { later, tap } = p.make(timers);
    const run = () => {
      p.setScreen("home"); p.setCam(null); p.setCursorOn(false);
      later(800, () => p.setCam(CAM_PROFIT));
      later(3300, () => p.setCam(null));
      tap(4000, EXP_CARD, null, () => p.setScreen("expenses"));
      later(5400, () => { p.setCursorOn(false); p.setCam(CAM_EXP); });
      later(8400, () => p.setCam(null));
      tap(9100, SHEET_X, null, () => p.setScreen("home"));
      tap(10300, TAB_INSIGHTS, null, () => p.setScreen("insights"));
      later(11700, () => { p.setCursorOn(false); p.setCam(CAM_OOS); });
      later(14700, () => p.setCam(null));
      tap(15400, TAB_HOME, null, () => p.setScreen("home"));
      later(16800, run);
    };
    run();
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <Phone cam={p.cam} cursor={{ on: p.cursorOn, at: p.at, state: p.cursor }}>
        <FigmaPhone screen={OWNER[p.screen as keyof typeof OWNER]} width={PW} alt="Owner app — analytics" />
        {/* the tab bar's orb: the same live one the voice beat taps (the export's baked-in orb sits under it) */}
        {p.screen !== "expenses" && <BarOrb />}
      </Phone>
    </>
  );
}

/** The owner app's tab-bar orb (at 194, 780 pt on the 390×844 screen), drawn with the voice beat's markup. */
const BAR_ORB = { x: 194, y: 780, d: 213.37 / 3 }; // the voice beat's orb is sized on a 3× screen
function BarOrb() {
  const sc = K / 3;
  return (
    <div className="bi-orb" style={{ left: OX + BAR_ORB.x * K - (BAR_ORB.d * K) / 2, top: OY + BAR_ORB.y * K - (BAR_ORB.d * K) / 2, transform: `scale(${sc})` }}>
      <div className="vr-orb" style={{ left: 0, top: 0, width: 213.37, height: 213.37 }}>
        <i className="vr-orb-ring" />
        <span className="vr-orb-btn"><i className="vr-blob a" /><i className="vr-blob b" /><i className="vr-blob c" /><i className="vr-sheen" /></span>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ beat 2: ask Riley (live HTML chat, deck/ui/riley-chat.tsx)
const PROMPT = "Run my Monday operations review for Northline Freight. Make a task list and tick each step off as you go. Ask me before you change anything.";
const REPLY_PLAN = "I’ll plan this review with a task list, then work through it. Let me start with this week’s loads.";
const REPLY_ASK = "The workbook is ready. Next, six tasks on the board — I need your OK before I create them.";
const REPLY_DONE = "Done. 3 loads are running late, 2 PODs are missing and 4 drivers have compliance due this week. The workbook is attached, and the six tasks are on the board.";
const APPROVE = "Rooler wants to create 6 tasks on the board: 2 missing PODs and 4 compliance items due in 7 days. Do you approve this action?";
const TOOLS = [3, 9, 16, 24, 31, 35, 38]; // "Used N tools" after each tick (the exports: 9 at 2 of 7, 31 at 5, 38 at 7)
const COMPOSER: Pt = { x: 190, y: 742 };
const SEND: Pt = { x: 351, y: 789 };
const ACCEPT: Pt = { x: 335, y: 686 }; // the approval card's Accept
const CAM_TYPED: Cam = { at: { x: 195, y: 770 }, z: 1.4 };
const CAM_TASKS: Cam = { at: { x: 195, y: 440 }, z: 1.4 };
const CAM_APPROVE: Cam = { at: { x: 195, y: 620 }, z: 1.45 };
const CAM_DONE: Cam = { at: { x: 195, y: 560 }, z: 1.3 };
const EMPTY: RileyChatState = { title: "New chat", draft: "" };
const TYPE_MS = 2500;
const TICK_MS = 900;

function AskRiley() {
  const p = usePhone("");
  const [s, setS] = useState<RileyChatState>(EMPTY);
  const [asked, setAsked] = useState(false); // the approval has been on screen — the clue stays from then on
  useEffect(() => {
    const timers: Timers = [];
    const { later, tap } = p.make(timers);
    const up = (patch: Partial<RileyChatState>) => setS((o) => ({ ...o, ...patch }));
    const run = () => {
      setS(EMPTY); p.setCam(null); p.setCursorOn(false);
      // tap the field, the request types in, letter by letter
      tap(500, COMPOSER, null, () => { up({ focus: true }); p.setCursorOn(false); p.setCam(CAM_TYPED); p.setAt(onStage({ x: 300, y: 820 }, CAM_TYPED)); });
      const t0 = 500 + TRAVEL + 380 + 400;
      const step = TYPE_MS / PROMPT.length;
      for (let n = 1; n <= PROMPT.length; n++) later(t0 + n * step, () => up({ draft: PROMPT.slice(0, n) }));
      // Send → the bubble, Riley thinks
      const tSend = t0 + TYPE_MS + 300;
      tap(tSend, SEND, CAM_TYPED, () => {
        up({ draft: "", focus: false, sent: PROMPT, thinking: true, title: "Monday Operations Review" });
        later(200, () => { p.setCursorOn(false); p.setCam(null); });
      });
      // the plan: seven tasks, none ticked
      const tPlan = tSend + TRAVEL + 380 + 1400;
      later(tPlan, () => { up({ thinking: false, done: 0, tools: 2, reply: REPLY_PLAN }); p.setCam(CAM_TASKS); });
      // they tick off one by one, up to the workbook
      for (let i = 1; i <= 5; i++) later(tPlan + 600 + i * TICK_MS, () => up({ done: i, tools: TOOLS[i - 1] }));
      // it stops and asks
      const tAsk = tPlan + 600 + 5 * TICK_MS + 900;
      later(tAsk, () => { up({ reply: REPLY_ASK, approve: APPROVE }); p.setCam(CAM_APPROVE); p.setAt(onStage({ x: 230, y: 560 }, CAM_APPROVE)); setAsked(true); });
      const tAccept = tAsk + 1800;
      tap(tAccept, ACCEPT, CAM_APPROVE, () => {
        up({ approve: undefined, reply: undefined });
        later(300, () => { p.setCursorOn(false); p.setCam(CAM_TASKS); });
        later(500, () => up({ done: 6, tools: TOOLS[5] }));
        later(500 + TICK_MS, () => up({ done: 7, tools: TOOLS[6] }));
        later(500 + TICK_MS + 700, () => { up({ reply: REPLY_DONE }); p.setCam(CAM_DONE); });
      });
      later(tAccept + TRAVEL + 380 + 500 + TICK_MS + 700 + 4500, run);
    };
    run();
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <Phone cam={p.cam} cursor={{ on: p.cursorOn, at: p.at, state: p.cursor }}><RileyChat width={PW} s={s} /></Phone>
    </>
  );
}

// ------------------------------------------------------------------ beat 3: or just talk to Riley (voice mode)
// Figma StyleFrames V3: the tab bar with the Riley orb 8056:18604 and voice mode 8056:19107, as the
// copies "Chats (deck)" 8160:98662 and "Voice · base / listening / speaking (deck)" 8159:98611…
// → public/figma/voice-*.png. The screens are exported bare (the deck's frame goes around them); the
// voice texts are live HTML on top of "Voice · base" so the question can come in word by word.
const VOICE = { chats: img("/figma/voice-chats.png"), base: img("/figma/voice-base.png") }; // "Chats (deck)" has its orb layer hidden
img("/figma/voice-listening.png"); img("/figma/voice-speaking.png"); // the states, for reference
const BOX = { w: (PW * 407.73) / 451.48, h: (PH * 882.37) / 920.69 }; // the screen opening, px
/** A screen of its own size, scaled to cover the opening (centred), like object-fit: cover. */
const cover = (w: number, h: number) => {
  const s = Math.max(BOX.w / w, BOX.h / h);
  return { s, dx: (BOX.w - w * s) / 2, dy: (BOX.h - h * s) / 2 };
};
const CH = { w: 1155.74, h: 2477.88 }; // "Chats" (pt × 3)
const VC = { w: 422.41, h: 898.72 }; // "Screen 04 · layers"
const CHC = cover(CH.w, CH.h);
const VCC = cover(VC.w, VC.h);
const ORB = { x: 471.18, y: 2177.26, d: 213.37 }; // the Riley button with its ring, in "Chats" — live HTML, Rooler's own (not the Figma orb)
/** a point of a cover-fitted screen → the 390-pt screen space the cursor and camera use */
const pt = (c: { s: number; dx: number; dy: number }, x: number, y: number): Pt => ({ x: (c.dx + x * c.s) / K, y: (c.dy + y * c.s) / K });
const ORB_PT = pt(CHC, ORB.x + ORB.d / 2, ORB.y + ORB.d / 2);
const CAM_ORB: Cam = { at: pt(CHC, ORB.x + ORB.d / 2, ORB.y + ORB.d / 2 - 120), z: 1.35 };
const CAM_TALK: Cam = { at: pt(VCC, VC.w / 2, 390), z: 1.3 };
// the question is written out as it's heard; Riley answers straight away, the same numbers as the owner app's Home
const ASK = "Bring me the report on my companies.";
const ANSWER = [
  "Net profit is $374,495 so far this month, on $1,247,548 gross.",
  "But you should know: 2 drivers are showing signs of leaving — Ivan Powell asked about final pay, and David Coleman’s home time keeps slipping.",
  "And coach 3 drivers on speeding — it’s pulling your safety score down.",
];
const ANSWER_LEN = ANSWER.join("").length;
const V = { tap: 900, ask: 2300, askMs: 38, speak: 4300, answer: 4700, ansMs: 24, end: 0 };
const V_DONE = V.answer + ANSWER_LEN * V.ansMs;
const V_BACK = V_DONE + 3400;
V.end = V_BACK + 1600;

type VoiceState = { screen: "chats" | "voice"; asked: number; status: "" | "Listening…" | "Speaking…"; said: number; pressed: boolean };
const V0: VoiceState = { screen: "chats", asked: 0, status: "", said: 0, pressed: false };

function TalkToRiley() {
  const p = usePhone("chats");
  const [s, setS] = useState<VoiceState>(V0);
  useEffect(() => {
    const timers: Timers = [];
    const { later, tap } = p.make(timers);
    const up = (patch: Partial<VoiceState>) => setS((o) => ({ ...o, ...patch }));
    const run = () => {
      setS(V0); p.setCursorOn(false); p.setCam(null);
      p.setAt(onStage({ x: 330, y: 640 }, null));
      later(300, () => p.setCam(CAM_ORB));
      tap(V.tap, ORB_PT, CAM_ORB, () => {
        up({ screen: "voice", status: "Listening…" });
        later(250, () => { p.setCursorOn(false); p.setCam(null); });
      });
      later(V.tap + TRAVEL + 180, () => up({ pressed: true }));
      for (let i = 1; i <= ASK.length; i++) later(V.ask + i * V.askMs, () => up({ asked: i }));
      later(V.speak, () => { up({ status: "Speaking…" }); p.setCam(CAM_TALK); });
      for (let i = 1; i <= ANSWER_LEN; i += 2) later(V.answer + i * V.ansMs, () => up({ said: Math.min(ANSWER_LEN, i + 1) }));
      later(V_BACK, () => p.setCam(null));
      later(V.end, run);
    };
    run();
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const voice = s.screen === "voice";
  const c = voice ? VCC : CHC;
  const sz = voice ? VC : CH;
  return (
    <Phone cam={p.cam} cursor={{ on: p.cursorOn, at: p.at, state: p.cursor }}>
      <div className="vr-phone" style={{ width: PW, height: PH }}>
        <img className="rc-frame" src={PHONE_FRAME} alt="" />
        <div className="vr-screen" style={{ left: OX, top: OY, width: BOX.w, height: BOX.h }}>
          <div className="vr-pt" style={{ left: c.dx, top: c.dy, width: sz.w, height: sz.h, transform: `scale(${c.s})` }}>
            {!voice ? (
              <>
                <img className="vr-img" src={VOICE.chats} alt="Owner app — Chats, with the Riley orb" />
                <div className={`vr-orb${s.pressed ? " press" : ""}`} style={{ left: ORB.x, top: ORB.y, width: ORB.d, height: ORB.d }}>
                  <i className="vr-orb-ring" />
                  <span className="vr-orb-btn"><i className="vr-blob a" /><i className="vr-blob b" /><i className="vr-blob c" /><i className="vr-sheen" /></span>
                </div>
              </>
            ) : (
              <>
                <img className="vr-img" src={VOICE.base} alt="Riley voice mode" />
                <i className={`vr-glow${s.status === "Speaking…" ? " speak" : ""}`} />
                {s.asked > 0 && (
                  <div className="vr-ask">
                    {ASK.slice(0, s.asked)}
                  </div>
                )}
                <div className="vr-answer">
                  {(() => {
                    // written out sentence after sentence; the earlier ones fade away as the next comes in
                    let left = s.said; let cur = 0;
                    const shown = ANSWER.map((l, i) => { const t = l.slice(0, Math.max(0, left)); if (left > 0) cur = i; left -= l.length; return t; });
                    return ANSWER.map((_, i) => shown[i] ? (
                      <span key={i} className={i === cur ? "now" : i === cur - 1 ? "past" : "gone"}>{shown[i]}</span>
                    ) : null);
                  })()}
                </div>
                {s.status && <div key={s.status} className="vr-status">{s.status}</div>}
              </>
            )}
          </div>
        </div>
        <i className="fphone-island vr-island" style={{ left: (PW * 162) / 451.48, top: (PH * 31) / 920.69, width: (PW * 128) / 451.48, height: (PH * 37) / 920.69 }} />
      </div>
    </Phone>
  );
}

// ------------------------------------------------------------------ the slide
const STEPS = ["Run your operations from anywhere", "Business intelligence in your pocket", "Ask Riley, and it gets done", "Or just talk to Riley"];

export const AI: SlideDef = {
  id: "ai", section: "ai", title: "Your whole TMS, one ask away", beats: STEPS.length,
  notes: [
    "Run your operations from anywhere: ask Riley in your Telegram group or in the web app — and since Rooler speaks MCP, from ChatGPT, Claude or Gemini too.",
    "And the owner app puts your whole business in your pocket: net profit, every expense down to the cent per mile, and your safety record against the national average.",
    "Or just ask Riley in plain words: it plans the work, ticks it off, asks for your OK before it changes anything — and it's done.",
    "And when you're behind the wheel or on the shop floor, don't even type: tap Riley and talk. Ask for an overview of your companies and Riley answers out loud, from your live data — like having your dispatcher, your accountant and your safety manager on speed dial.",
  ],
  render: ({ beat }) => (
    <section className="slide on">
      <Marks />
      <div className="score-head">
        <div className="eyebrow"><i className="dash" style={{ background: "var(--ai)" }} />Riley · AI</div>
        <h2 className="display">Your whole TMS, one ask away</h2>
        <div className="steps">
          {STEPS.map((s, i) => <div key={s} className={beat === i ? "on" : ""}>{s}</div>)}
        </div>
      </div>
      {beat === 0 && <Anywhere />}
      {beat === 1 && <Numbers />}
      {beat === 2 && <AskRiley />}
      {beat === 3 && <TalkToRiley />}
    </section>
  ),
};
