"use client";
/**
 * The board's own Telegram chat and broker email, drawn in the app's style
 * (rooler-apps widgets/chat, Lucide icons) over the real board capture. Message
 * content is illustrative (by request); the load, route and the broker's email
 * subject and request come from the board data.
 */
import { RiTelegramLine } from "@remixicon/react";
import { CheckCheck, CircleCheck, FileText, Image as ImageIcon, Mail, Paperclip, Reply, Search, SendHorizontal, Smile, X } from "lucide-react";

const File = ({ name, img }: { name: string; img?: boolean }) => (
  <span className="cm-file">{img ? <ImageIcon /> : <FileText />}{name}</span>
);

export function ChatPanel() {
  return (
    <div className="cm-panel" style={{ left: 872, top: 346, width: 600, height: 600 }}>
      <div className="cm-head">
        <span className="cm-av">PE</span>
        <div className="cm-who"><b>Priya Ellis</b><span>Load 4438 · Lacey, WA → Indianapolis, IN</span></div>
        <span className="cm-chip"><RiTelegramLine />Telegram</span>
        <X className="cm-x" />
      </div>
      <div className="cm-search"><Search />Search in chat…</div>
      <div className="cm-body">
        <div className="cm-day">Today</div>
        <div className="cm-msg in"><p>Loaded at Lacey, seal 418203. BOL attached.</p><File name="BOL_4438.pdf" /><time>06:12</time></div>
        <div className="cm-sys"><CircleCheck />BOL saved to load 4438</div>
        <div className="cm-msg out"><p>Got it, thanks Priya. ETA to Indianapolis?</p><time>06:14 <CheckCheck size={13} /></time></div>
        <div className="cm-msg in"><p>Tomorrow around 1 PM. Planning to fuel in Billings.</p><time>06:20</time></div>
        <div className="cm-msg out"><p>Take Pilot #417 in Billings from your fuel plan — 32¢ cheaper.</p><time>06:21 <CheckCheck size={13} /></time></div>
        <div className="cm-msg in"><p>👍 Will do</p><time>06:22</time></div>
      </div>
      <div className="cm-input">
        <Paperclip className="cm-i" /><span>Write a message…</span><Smile className="cm-i" />
        <i className="cm-send"><SendHorizontal /></i>
      </div>
    </div>
  );
}

export function EmailPanel() {
  return (
    <div className="cm-panel" style={{ left: 880, top: 236, width: 640, height: 630 }}>
      <div className="cm-head">
        <span className="cm-av mail"><Mail /></span>
        <div className="cm-who"><b>Re: Load 171232: Santa Fe Springs, CA - Saddle Brook, NJ</b><span>Archer Cargo · linked to load 171232</span></div>
        <span className="cm-chip mail"><Mail />Email</span>
        <X className="cm-x" />
      </div>
      <div className="cm-body mail">
        <div className="cm-mail">
          <div className="cm-mail-top"><b>Archer Cargo</b><time>Nov 25, 1:20 PM</time></div>
          <div className="cm-to">to dispatch@acme-logistics.com</div>
          <p>Once the trailer is loaded, please send us a picture of the loaded freight along with the BOL before the trailer is sealed, so we can review and confirm that everything is good to go.</p>
        </div>
        <div className="cm-mail me">
          <div className="cm-mail-top"><b>James Woods</b><time>Nov 25, 3:05 PM</time></div>
          <div className="cm-to">to Archer Cargo · cc driver</div>
          <p>Loaded and sealed (seal 77120). BOL and freight photos attached — ETA Saddle Brook Thursday 10:00.</p>
          <div className="cm-files"><File name="BOL_171232.pdf" /><File name="freight_1.jpg" img /><File name="seal.jpg" img /></div>
        </div>
      </div>
      <div className="cm-input">
        <Reply className="cm-i" /><span>Reply all…</span><Paperclip className="cm-i" />
        <i className="cm-send"><SendHorizontal /></i>
      </div>
    </div>
  );
}
