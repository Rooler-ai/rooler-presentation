"use client";
/**
 * Riley works wherever the team does: in a Telegram group it takes the POD the
 * driver sends, attaches it to the load and closes it for invoicing; the same
 * system answers in ChatGPT and Claude (the app's External AI connector — they
 * ask before every change) and in Rooler itself. Chat content is illustrative;
 * the Riley mark is the app's own (shared/ui/icons/riley-logo).
 */
import { CheckCircle2, Image as ImageIcon, SendHorizontal, Users } from "lucide-react";
import type { SlideDef } from "@/deck/engine/types";
import { PHONE_FRAME } from "@/deck/ui/figma-phone";
import { RileyBadge, RileyMark } from "@/shared/ui/icons/riley-logo";
import { Head, img, Marks } from "./kit";

const T = (f: string) => img(`/tools/${f}`);
img(PHONE_FRAME);

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const FW = 451.48, FH = 920.69;

function GroupChat() {
  return (
    <div className="rl-phone" style={{ aspectRatio: `${FW} / ${FH}` }}>
      <div className="rl-screen" style={{ left: pct(21.69, FW), top: pct(19.52, FH), width: pct(407.73, FW), height: pct(882.37, FH) }}>
        <div className="rl-tg-head">
          <span className="rl-group"><Users /></span>
          <div><b>Load 4438 · Lacey → Indianapolis</b><span>Priya, Erin (dispatch), Riley</span></div>
        </div>
        <div className="rl-tg-body">
          <div className="rl-m in"><em>Priya Ellis</em><span className="rl-photo"><ImageIcon />POD_4438.jpg</span><p>Delivered. Here's the POD</p></div>
          <div className="rl-m riley">
            <em><RileyBadge className="rl-badge" />Riley</em>
            <p>POD matched to load 4438 and attached.</p>
            <span className="rl-done"><CheckCircle2 />Load closed — ready for invoicing</span>
          </div>
          <div className="rl-m out"><p>Thanks 👍</p></div>
        </div>
        <div className="rl-tg-input"><span>Message</span><i><SendHorizontal /></i></div>
      </div>
      <img className="rl-frame" src={PHONE_FRAME} alt="" />
      <i className="fphone-island" style={{ left: pct(162, FW), top: pct(31, FH), width: pct(128, FW), height: pct(37, FH) }} />
    </div>
  );
}

type Surface = { logo: React.ReactNode; name: string; ask: string; answer: string };
const SURFACES: Surface[] = [
  { logo: <img src={T("chatgpt.svg")} alt="" />, name: "ChatGPT", ask: "Create a load from this rate con for Ivan Powell", answer: "Ivan Powell can't drive — no road test certificate. Want another driver?" },
  { logo: <img src={T("claude.svg")} alt="" />, name: "Claude", ask: "Which drivers are ready for a load tomorrow?", answer: "Here are the ready drivers, nearest to the pickup first." },
  { logo: <span className="rl-mark"><RileyMark /></span>, name: "Riley in Rooler", ask: "Today's dispatch picture", answer: "Loads, open problems and who's waiting on you — on one card." },
];

export const DISPATCH_RILEY: SlideDef = {
  id: "s04c-riley", section: "dispatch", title: "Riley", beats: 1,
  notes: [
    "And you don't even have to open Rooler. Riley sits in the group chat: the driver drops the POD, Riley attaches it to the load and closes it for invoicing. The same system answers in ChatGPT and Claude — create a load, check a driver, anything you can do on the web — and they ask before every change.",
  ],
  render: () => (
    <section className="slide on">
      <Marks />
      <div className="rl-head">
        <Head sec="dispatch" title="Run it from anywhere" />
        <p className="rl-lead">Everything you can do on the web, Riley can do — in your group chat, in ChatGPT or Claude, or in Rooler.</p>
      </div>
      <div className="rl-stage">
        <GroupChat />
        <div className="rl-surfaces">
          {SURFACES.map((s) => (
            <div key={s.name} className="rl-card">
              <div className="rl-card-head">{s.logo}<b>{s.name}</b></div>
              <div className="rl-ask">{s.ask}</div>
              <div className="rl-answer"><RileyBadge className="rl-badge" />{s.answer}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  ),
};

