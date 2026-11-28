"use client";
/**
 * The deck's Telegram group chat in the Figma iPhone frame — the approved one from
 * the Riley slide (dispatch-riley.tsx, `.rl-*` in kit.css), with the messages passed
 * in. `large` sets the text up for a projector when the phone is the whole stage.
 */
import type { ReactNode } from "react";
import { ArrowUp, ChevronLeft, Mic, Paperclip, Smile } from "lucide-react";
import { PHONE_FRAME } from "@/deck/ui/figma-phone";

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const FW = 451.48, FH = 920.69;

/** Telegram's own look (iOS): the doodle wallpaper, the grey bar with Back, bubbles with tails and times. */
export function TgChat({ title, members, height, large, avatar = "/figma/acme-logo.jpg", draft = "", children }: { title: string; members: string; height: number; large?: boolean; avatar?: string; draft?: string; children: ReactNode }) {
  return (
    <div className={`rl-phone${large ? " tgx" : ""}`} style={{ height, aspectRatio: `${FW} / ${FH}` }}>
      <div className="rl-screen" style={{ left: pct(21.69, FW), top: pct(19.52, FH), width: pct(407.73, FW), height: pct(882.37, FH) }}>
        <div className="tg-head">
          <span className="tg-back"><ChevronLeft />Chats</span>
          <div className="tg-title"><b>{title}</b><span>{members}</span></div>
          <span className="tg-ava"><img src={avatar} alt="" /></span>
        </div>
        <div className="rl-tg-body tg-wall">{children}</div>
        <div className="tg-input"><Paperclip className="tg-i" />
          <span className={draft ? "typed" : ""}>{draft ? <em>{draft}<i className="tg-caret" /></em> : "Message"}<Smile /></span>
          {draft ? <i className="tg-send"><ArrowUp /></i> : <Mic className="tg-i" />}
        </div>
      </div>
      <img className="rl-frame" src={PHONE_FRAME} alt="" />
      <i className="fphone-island" style={{ left: pct(162, FW), top: pct(31, FH), width: pct(128, FW), height: pct(37, FH) }} />
    </div>
  );
}
