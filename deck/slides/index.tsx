"use client";
/**
 * The deck, in the order of docs/script.md (draft 2), with a bento opener per
 * module. Slide types and rules: docs/standard.md, deck/slides/kit.tsx.
 * Every visual is a capture of the real app on recorded, masked data, preloaded.
 */
import type { SlideDef } from "@/deck/engine/types";
import { CURSOR_ASSETS } from "@/deck/ui/cursor";
import { OrbitingCircles } from "@/deck/ui/orbiting-circles";
import { QRCodeSVG } from "qrcode.react";
import { Badge } from "@/shared/ui/components/badge";
import { FigmaPhone, PHONE_FRAME } from "@/deck/ui/figma-phone";
import { DISPATCH } from "./dispatch";
import { DISPATCH_PROBLEM } from "./dispatch-problem";
import { DISPATCH_BLOCKS } from "./dispatch-blocks";
import { ACCOUNTING } from "./accounting";
import { DRIVERS } from "./drivers";
import { RETENTION } from "./retention";
import { FLEET } from "./fleet";
import { HIRING } from "./hiring";
import { Head, img, Marks, S, usedImages } from "./kit";
import { CONNECT } from "./connect";
import { MOSAIC } from "./mosaic";
import { SAFETY } from "./safety";
import { AI } from "./ai";
import { SAVINGS } from "./savings";

// Module level, so they are in the preload list.
const COVER_BOARD = S("cover-live-board");
// Screens from the Rooler-AI Figma (7755:90071 owner app home, 7751:97293 driver navigation), in its iPhone frame.
const OWNER_SCREEN = img("/figma/screen-owner-home.png");
const DRIVER_SCREEN = img("/figma/screen-driver-navigation.png");
img(PHONE_FRAME);

/** A shadcn Badge pill that drifts a little, all the time. */
const Float = ({ left, top, color, title, text, delay }: { left: number; top: number; color: string; title: string; text: string; delay: number }) => (
  <Badge variant="outline" className="cover-badge" style={{ left, top, animationDelay: `${delay}s` }}>
    <i className="dot" style={{ background: color }} />
    <b>{title}</b>
    <span>{text}</span>
  </Badge>
);

// ------------------------------------------------------------------ §1 Cover
const COVER: SlideDef = {
  id: "s01-cover", section: "intro", title: "Cover", beats: 1,
  notes: ["Dispatch, safety, hiring, fleet and fuel — one platform, built inside a carrier that runs on it every day."],
  render: () => (
    <section className="slide cover on">
      <Marks />
      <img className="wordmark" src="/ref/logos/rooler_black.svg" alt="Rooler" />
      <div className="cover-text">
        <h1 className="display">The self-driving TMS for carriers</h1>
        <p className="lead">Safety, HR, fleet, compliance, fuel and navigation on one platform, with AI agents on the web, in the owner app and in Telegram.</p>
      </div>
      <p className="cover-foot">rooler.ai</p>
      <div className="pane cover-pane" />
      <div className="art blob" style={{ right: -260, bottom: -320, width: 1000, height: 1000, ["--c" as string]: "var(--blue)" }} />
      <svg className="art arcs" viewBox="0 0 1000 1000" style={{ right: -320, top: -140, width: 1200, height: 1200 }}>
        <g fill="none" stroke="#D3D6DC" strokeWidth="1.2">
          <circle cx="500" cy="500" r="480" /><circle cx="500" cy="500" r="400" strokeDasharray="2 10" />
          <circle cx="500" cy="500" r="320" /><circle cx="500" cy="500" r="240" strokeDasharray="2 10" />
        </g>
        <g fill="#1F7BD1"><circle cx="500" cy="20" r="5" /><circle cx="820" cy="820" r="5" /></g>
      </svg>
      <Float left={980} top={118} color="var(--fuel)" title="Truck 1042" text="Fuel 72% · 1,240 mi this week" delay={0} />
      <Float left={1560} top={300} color="var(--driver)" title="Load 48213" text="In transit · ETA 14:20" delay={1.3} />
      <Float left={1000} top={830} color="var(--ai)" title="Assistant" text="Draft work order ready · Approve?" delay={2.4} />
      <div className="cover-devices">
        <div className="monitor"><div className="monitor-screen"><img src={COVER_BOARD} alt="Rooler web app — live board" /></div></div>
        <div className="dev back"><FigmaPhone screen={OWNER_SCREEN} width={203} alt="Owner app" /></div>
        <div className="dev front"><FigmaPhone screen={DRIVER_SCREEN} width={203} alt="Driver app navigation" /></div>
      </div>
    </section>
  ),
};

// ------------------------------------------------------------------ §2 Your office today
const TOOLS_TODAY = ["Dispatch software", "ELD portal", "Fuel card portal", "Spreadsheets", "Driver files", "Job boards", "Messengers", "Email"];
const OFFICE: SlideDef = {
  id: "s02-office", section: "intro", title: "Your office today", beats: 2,
  notes: [
    "Here's a carrier's office today: one tool for every job.",
    "The same load, truck and driver typed into six places — and nobody sees the whole picture until something goes wrong.",
  ],
  render: ({ beat }) => (
    <section className="slide on k-statement">
      <Marks />
      <Head sec="intro" title="Your office today" />
      <div className="k-area" style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 56 }}>
        <h2 className="display">The same load, typed into six places.</h2>
        <div className="k-chips">
          {TOOLS_TODAY.map((t) => <span key={t} className="chip">{t}</span>)}
        </div>
        <div className="k-chips" style={{ visibility: beat ? "visible" : "hidden" }}>
          {["Load typed again", "Truck typed again", "Driver typed again", "Nobody sees the whole picture"].map((t) => (
            <span key={t} className="chip warn">{t}</span>
          ))}
        </div>
      </div>
    </section>
  ),
};

// ------------------------------------------------------------------ §3 One sidebar
const MODULES = ["Dispatch", "Hiring", "Drivers", "Safety", "Fleet", "Fuel"];
const SIDEBAR: SlideDef = {
  id: "s03-one-sidebar", section: "intro", title: "One sidebar", beats: MODULES.length + 1,
  notes: [
    "In Rooler it's one sidebar over the same loads, trucks and people.",
    "Let's walk through a day, starting where the money is — dispatch.",
  ],
  render: ({ beat }) => (
    <section className="slide on k-statement">
      <Marks />
      <Head sec="intro" title="One platform" />
      <div className="k-area" style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 56 }}>
        <h2 className="display">One sidebar over the same loads, trucks and people.</h2>
        <div className="k-chips">
          {MODULES.map((m, i) => (
            <span key={m} className={`chip${beat === 0 ? "" : i === beat - 1 ? " hot" : i < beat - 1 ? "" : " dim"}`}>{m}</span>
          ))}
        </div>
      </div>
    </section>
  ),
};

// ------------------------------------------------------------------ §41 One system
const CHAIN = [
  ["Medical card expires", "Can't drive", "Load held"],
  ["Pre-trip fails", "Issue opens", "Repair shop nearby"],
  ["Safety event", "Driver's score moves"],
];
const ONE_SYSTEM: SlideDef = {
  id: "s41-one-system", section: "close", title: "One system", beats: CHAIN.length,
  notes: ["One event moves through the whole company by itself. That's what one system gives your office."],
  render: ({ beat }) => (
    <section className="slide on k-statement">
      <Marks />
      <Head sec="close" title="One event, the whole company" />
      <div className="k-area k-chain" style={{ justifyContent: "center" }}>
        {CHAIN.map((row, r) => (
          <div key={r} className={`row${r <= beat ? " on" : ""}`}>
            {row.map((c, i) => (
              <span key={c} style={{ display: "contents" }}>
                {i > 0 && <span className="arrow">→</span>}
                <span className="chip">{c}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  ),
};

// ------------------------------------------------------------------ the tools a carrier juggles (at the end, by request)
// Placeholder labels — replaced by the tools' logos (SVGs to come).
const INNER = ["ELD portal", "Fuel cards", "Load board", "Spreadsheets", "Messengers"];
const OUTER = ["Dispatch software", "Payroll", "Accounting", "Driver files", "Job boards", "Email", "Maps", "DOT portal"];
const TOOLS: SlideDef = {
  id: "tools", section: "close", title: "Too many tools", beats: 1,
  notes: ["Today a carrier juggles a dozen tools that don't talk to each other. Rooler puts them on one platform."],
  render: () => (
    <section className="slide on">
      <Marks />
      <Head sec="close" title="One place for every tool" />
      <div className="tools">
        <div className="points">
          <div className="pt"><h3>Typed once</h3><p>The same load, truck and driver — one record, not six.</p></div>
          <div className="pt"><h3>Seen by everyone</h3><p>Dispatch, safety, HR and fleet work from the same live data.</p></div>
          <div className="pt"><h3>Nothing falls between</h3><p>An expired document holds the load; a failed pre-trip opens the repair.</p></div>
        </div>
        <div className="orbit">
          <div className="hub"><img src="/ref/logos/rooler_black.svg" alt="Rooler" /></div>
          <OrbitingCircles radius={170} iconSize={104} duration={34} path>
            {INNER.map((t) => <div key={t} className="tool">{t}</div>)}
          </OrbitingCircles>
          <OrbitingCircles radius={320} iconSize={112} duration={52} reverse path>
            {OUTER.map((t) => <div key={t} className="tool">{t}</div>)}
          </OrbitingCircles>
        </div>
      </div>
    </section>
  ),
};

// ------------------------------------------------------------------ §42 Close
const SETUP_URL = "https://rooler.ai/demo";
// the tools a carrier juggles today — their real logos on the orbit (public/tools; indeed, maps, whatsapp, adp
// from Simple Icons; DAT and Comdata from their own sites). `w` = a wide wordmark, drawn wider than a square icon
type Logo = { src: string; alt: string; w?: boolean };
const T_ = (f: string) => img(`/tools/${f}`);
const INNER_LOGOS: Logo[] = [
  { src: T_("telegram.svg"), alt: "Telegram" }, { src: T_("gmail.svg"), alt: "Gmail" }, { src: T_("excel.svg"), alt: "Excel" },
  { src: T_("whatsapp.svg"), alt: "WhatsApp" }, { src: T_("truckerpath.png"), alt: "Trucker Path" },
];
const OUTER_LOGOS: Logo[] = [
  { src: T_("samsara.svg"), alt: "Samsara", w: true }, { src: T_("datatruck.svg"), alt: "Datatruck", w: true }, { src: T_("dat-logo.svg"), alt: "DAT", w: true },
  { src: T_("comdata.png"), alt: "Comdata", w: true }, { src: T_("quickbooks.svg"), alt: "QuickBooks" }, { src: T_("indeed-wordmark.svg"), alt: "Indeed", w: true },
  { src: T_("adp.svg"), alt: "ADP" }, { src: T_("motive.svg"), alt: "Motive", w: true }, { src: T_("fleetio.svg"), alt: "Fleetio", w: true },
];
// the close: the tools a carrier juggles orbit one QR code with the Rooler mark — scan it, set it up
const CLOSE: SlideDef = {
  id: "s42-close", section: "close", title: "Close", beats: 1,
  notes: ["Every tool you juggle today, on one platform. Scan the code and let's set it up for your fleet."],
  render: () => (
    <section className="slide on">
      <Marks />
      <div className="close-qr">
        <div className="close-qr-text">
          <h1 className="display">Let&apos;s set it up for your fleet</h1>
          <p>Scan the code — rooler.ai/demo</p>
        </div>
        <div className="orbit">
          <div className="qr-hub">
            <QRCodeSVG value={SETUP_URL} size={176} level="H" marginSize={0} fgColor="#111827"
              imageSettings={{ src: "/ref/logos/rooler_blue_qr.svg", height: 58, width: 51, excavate: true }} />
          </div>
          <OrbitingCircles radius={250} iconSize={76} duration={34} path>
            {INNER_LOGOS.map((l) => <div key={l.alt} className="tool-logo"><img src={l.src} alt={l.alt} /></div>)}
          </OrbitingCircles>
          <OrbitingCircles radius={400} iconSize={96} duration={52} reverse path>
            {OUTER_LOGOS.map((l) => <div key={l.alt} className={`tool-logo${l.w ? " wide" : ""}`}><img src={l.src} alt={l.alt} /></div>)}
          </OrbitingCircles>
        </div>
      </div>
    </section>
  ),
};

export const SLIDES: SlideDef[] = [
  COVER, MOSAIC, CONNECT,
  DISPATCH_PROBLEM,
  DISPATCH_BLOCKS,
  ...DISPATCH,
  ACCOUNTING,
  ...HIRING,
  ...DRIVERS,
  ...RETENTION,
  ...SAFETY,
  ...FLEET,
  AI,
  SAVINGS,
  CLOSE,
];

/** Everything the slides show — preloaded when the deck opens. */
export const PRELOAD = [...usedImages(), ...CURSOR_ASSETS];
