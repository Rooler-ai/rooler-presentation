"use client";
/**
 * Riley's chat in the owner app, as live HTML in the Figma iPhone frame — so the
 * prompt can type in, the tasks can tick off one by one and the approval card can
 * slide in. Look and text from the Rooler-AI Figma "Riley · … (deck)" frames
 * (7879:96362…, exported as public/figma/riley-*.png): the screen is laid out at
 * its own 390 × 844 pt and scaled into the phone. Styles: deck/ref/ai.css (.rc-*).
 */
import { ArrowUp, AudioLines, Check, ChevronDown, ChevronLeft, Paperclip, SquarePen, Wrench } from "lucide-react";
import { PHONE_FRAME } from "@/deck/ui/figma-phone";

const FW = 451.48, FH = 920.69;
const pct = (v: number, of: number) => `${(v / of) * 100}%`;
/** The status bar, cut from the Figma export (the screen's top 54 pt). */
export const RC_STATUS = "/figma/riley-new.png";

export const RC_TASKS = [
  "Scope to Northline Freight and plan the review",
  "Find loads delivering this week running late or at risk — 3 found",
  "POD check for loads delivered since Friday — 2 missing",
  "This week’s inspections + driver compliance — 4 due in 7 days",
  "Build Excel workbook (Late Loads, POD Exceptions, Compliance Due)",
  "Create board tasks for missing PODs / compliance due in 7 days",
  "Write 5-line summary",
];

export type RileyChatState = {
  title: string;
  /** text in the composer (typing); "" = empty */
  draft: string;
  /** the composer has focus (caret shows) */
  focus?: boolean;
  /** the request, once sent */
  sent?: string;
  thinking?: boolean;
  /** the task list: undefined = not yet; n = ticked so far */
  done?: number;
  tools?: number;
  /** Riley's reply under the tools line */
  reply?: string;
  /** the approval card docked over the composer */
  approve?: string;
};

export function RileyChat({ width, s }: { width: number; s: RileyChatState }) {
  const k = (width * (407.73 / FW)) / 390;
  return (
    <div className="rc-phone" style={{ width, aspectRatio: `${FW} / ${FH}` }}>
      <img className="rc-frame" src={PHONE_FRAME} alt="" />
      <div className="rc-screen" style={{ left: pct(21.69, FW), top: pct(19.52, FH), width: 390 * k, height: 844 * k }}>
        <div className="rc-pt" style={{ transform: `scale(${k})` }}>
          <div className="rc-status" style={{ backgroundImage: `url(${RC_STATUS})` }} />
          <div className="rc-head"><ChevronLeft className="rc-back" /><b>{s.title}</b><SquarePen className="rc-edit" /></div>
          <div className="rc-view" style={{ paddingBottom: s.approve ? 160 : 12 }}>
            {s.sent && <div className="rc-me">{s.sent}</div>}
            {s.thinking && <div className="rc-think">Thinking<i /><i /><i /></div>}
            {s.done !== undefined && (
              <div className="rc-tasks">
                <div className="rc-tasks-h">Tasks · {s.done} of {RC_TASKS.length}</div>
                {RC_TASKS.map((t, i) => (
                  <div key={t} className={`rc-task${i < s.done! ? " on" : ""}`}>
                    {i < s.done! ? <Check key="c" className="rc-check" strokeWidth={2.6} /> : <i className="rc-ring" />}
                    <span>{t}</span>
                  </div>
                ))}
              </div>
            )}
            {s.tools !== undefined && <div className="rc-tools"><Wrench />Used {s.tools} tools<ChevronDown /></div>}
            {s.reply && <div className="rc-reply">{s.reply}</div>}
          </div>
          <div className={`rc-approve${s.approve ? " on" : ""}`}>
            <p>{s.approve}</p>
            <div><span className="rc-btn">Reject</span><span className="rc-btn blue">Accept</span></div>
          </div>
          <div className="rc-input">
            <div className={`rc-text${s.draft ? " typed" : ""}`}>
              <span>{s.draft || (s.focus ? "" : "Your message...")}{s.focus && <i className="rc-caret" />}</span>
            </div>
            <span className="rc-clip"><Paperclip /></span>
            <span className="rc-send">{s.draft ? <ArrowUp /> : <AudioLines />}</span>
          </div>
          <i className="rc-home" />
        </div>
      </div>
      <i className="fphone-island" style={{ left: pct(162, FW), top: pct(31, FH), width: pct(128, FW), height: pct(37, FH) }} />
    </div>
  );
}
