"use client";
/**
 * Slide 2 — the problem: a trucking company runs each process in a different
 * system, and none of them are connected. Real tools, shown by their real
 * logos and (where the vendor publishes one) a real product screenshot from
 * the vendor's own site — public/tools/. Nothing of Rooler on this slide.
 *
 * Bento after the Figma "Bento Grid Template (2)" (no slide title, slate
 * canvas, tiles of different kinds), with fewer tiles: the message on the
 * left, five processes on the right.
 */
import type { SlideDef } from "@/deck/engine/types";
import { img } from "./kit";

const T = (f: string) => img(`/tools/${f}`);

type Logo = { src: string; h: number; alt: string };
const L = {
  datatruck: { src: T("datatruck.svg"), h: 30, alt: "Datatruck" },
  quickmanage: { src: T("quickmanage-logo.png"), h: 30, alt: "QuickManage" },
  fleetio: { src: T("fleetio.svg"), h: 36, alt: "Fleetio" },
  samsara: { src: T("samsara.svg"), h: 24, alt: "Samsara" },
  motive: { src: T("motive.svg"), h: 26, alt: "Motive" },
  telegram: { src: T("telegram.svg"), h: 92, alt: "Telegram" },
  outlook: { src: T("outlook.svg"), h: 92, alt: "Outlook" },
  gmail: { src: T("gmail.svg"), h: 80, alt: "Gmail" },
  excel: { src: T("excel.svg"), h: 92, alt: "Excel" },
  sheets: { src: T("googlesheets.svg"), h: 92, alt: "Google Sheets" },
  quickbooks: { src: T("quickbooks.svg"), h: 88, alt: "QuickBooks" },
  call2action: { src: T("call2action.svg"), h: 84, alt: "Call2Action" },
  fleetmule: { src: T("fleetmule.svg"), h: 24, alt: "FleetMule" },
} satisfies Record<string, Logo>;

const Logos = ({ items, className = "" }: { items: Logo[]; className?: string }) => (
  <div className={`pz-logos ${className}`}>
    {items.map((l) => <img key={l.alt} src={l.src} alt={l.alt} style={{ height: l.h }} />)}
  </div>
);

const Head = ({ n, title }: { n: string; title: string }) => (
  <div className="pz-head">
    <span className="pz-n">{n}</span>
    <h3>{title}</h3>
    <span className="pz-off" title="Not connected to the others">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 15l-2 2a3 3 0 1 1-4-4l3-3M15 9l2-2a3 3 0 1 1 4 4l-3 3M4 4l16 16" /></svg>
      own login
    </span>
  </div>
);

export const MOSAIC: SlideDef = {
  id: "s02-office", section: "intro", title: "Your office today", beats: 1,
  notes: [
    "This is how a carrier runs today: loads in a TMS like Datatruck or QuickManage, maintenance in Fleetio, the trucks in Samsara or Motive, drivers on Telegram, brokers on Outlook and Gmail, settlements in Excel and QuickBooks, an AI caller like Call2Action for recruiting, FleetMule for safety. Every process in its own system — none of them talk to each other, so your people are the connection.",
  ],
  render: () => (
    <section className="slide on mosaic">
      <div className="pz">
        {/* the message */}
        <div className="pz-tile pz-msg">
          <span className="eyebrow">A carrier's office today</span>
          <h2>Every process in a different system.</h2>
          <p>None of them talk to each other — your people carry the work from one to the next.</p>
          <div className="pz-count">
            <div><b>7+</b><span>systems</span></div>
            <div><b>7+</b><span>logins</span></div>
            <div><b>0</b><span>connections</span></div>
          </div>
        </div>

        {/* loads & dispatch — wide, real screenshots */}
        <div className="pz-tile pz-dispatch">
          <Head n="01" title="Loads & dispatch" />
          <Logos items={[L.datatruck, L.quickmanage]} />
          <div className="pz-shots">
            <img className="s1" src={T("shot-quickmanage.png")} alt="QuickManage KPI board" />
            <img className="s2" src={T("shot-datatruck.avif")} alt="Datatruck load management" />
          </div>
        </div>

        {/* fleet maintenance */}
        <div className="pz-tile pz-fleet">
          <Head n="02" title="Fleet & safety" />
          <Logos items={[L.fleetio, L.fleetmule]} />
          <div className="pz-shot"><img src={T("shot-fleetio.png")} alt="Fleetio inspection form" /></div>
        </div>

        {/* ELD & tracking */}
        <div className="pz-tile pz-eld">
          <Head n="03" title="Tracking" />
          <Logos items={[L.samsara, L.motive]} />
          <div className="pz-shot dark"><video src="/tools/tracking-hero.mp4" autoPlay muted loop playsInline preload="auto" /></div>
        </div>

        {/* messages */}
        <div className="pz-tile pz-icons">
          <Head n="04" title="Chats & hiring" />
          <Logos className="big" items={[L.telegram, L.outlook, L.gmail]} />
          <Logos className="big pz-second" items={[L.call2action]} />
          <span className="pz-cap">Driver chats on Telegram, brokers in Outlook and Gmail, an AI caller for applicants</span>
        </div>

        {/* settlements & accounting */}
        <div className="pz-tile pz-icons">
          <Head n="05" title="Accounting" />
          <Logos className="big" items={[L.excel, L.sheets, L.quickbooks]} />
          <span className="pz-cap">Settlements in spreadsheets, the books in QuickBooks</span>
        </div>
      </div>
    </section>
  ),
};
