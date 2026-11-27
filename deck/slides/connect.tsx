"use client";
/**
 * Slide 3 — one system: the website's "How it connects" signal map
 * (rooler-website src/components/marketing/SignalMap.astro), as one animated
 * scene. Rooler in the middle with its departments; every partner, channel and
 * data source joined to it by a Magic UI animated beam. Same nodes and wording
 * as the website. Left: both ways · top/bottom: data comes in · right: goes out.
 */
import { useRef, type ComponentType, type RefObject, type SVGProps } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { AnimatedBeam } from "@/deck/ui/animated-beam";
import {
  IconBankNote01, IconBarChart03, IconBell, IconCalendar, IconContainer, IconCpuChip01, IconCreditCard02,
  IconFuel, IconMarkerPin01, IconPhone, IconRoute, IconShieldTick, IconSignal01, IconTruck01, IconUserPlus01, IconUsers01,
} from "@/shared/ui/icons/untitled-icons";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;
type Side = "left" | "right" | "top" | "bottom";
type Node = { id: string; label: string; via: string; icon: Icon; tone: string; side: Side; x: number; y: number; dur: number; delay: number };

const C = { green: "#3FB950", orange: "#F5A524", violet: "#A78BFA", blue: "#4C9BE8", red: "#F25F5C" };
// Website coordinates (1200×640) × 1.6, shifted down 28.
const LY = [214, 409, 607, 802];
const NODES: Node[] = [
  { id: "drivers", label: "Drivers", via: "App · Telegram · AI calls", icon: IconPhone, tone: C.green, side: "left", x: 210, y: LY[0]!, dur: 5.2, delay: 0 },
  { id: "brokers", label: "Brokers & shippers", via: "EDI · confirmations · invoices", icon: IconContainer, tone: C.orange, side: "left", x: 210, y: LY[1]!, dur: 5.8, delay: 1.4 },
  { id: "candidates", label: "Candidates", via: "Applications · referrals · e-sign", icon: IconUserPlus01, tone: C.violet, side: "left", x: 210, y: LY[2]!, dur: 5.4, delay: 2.6 },
  { id: "inbox", label: "Email & calendar", via: "Outlook · Gmail", icon: IconCalendar, tone: C.blue, side: "left", x: 210, y: LY[3]!, dur: 5.0, delay: 3.5 },
  { id: "eld", label: "ELD & telematics", via: "Samsara", icon: IconSignal01, tone: C.blue, side: "top", x: 704, y: 110, dur: 3.8, delay: 0.8 },
  { id: "maps", label: "Maps & routing", via: "Google · HERE", icon: IconMarkerPin01, tone: C.blue, side: "top", x: 960, y: 110, dur: 3.4, delay: 2.0 },
  { id: "fmcsa", label: "FMCSA & DOT data", via: "Inspections · SMS · carrier safety", icon: IconShieldTick, tone: C.red, side: "top", x: 1216, y: 110, dur: 3.8, delay: 3.1 },
  { id: "fuel", label: "Fuel cards & tolls", via: "WEX · EFS · Comdata · Bestpass", icon: IconFuel, tone: C.orange, side: "bottom", x: 960, y: 880, dur: 3.4, delay: 1.7 },
  { id: "quickbooks", label: "Accounting export", via: "QuickBooks", icon: IconCreditCard02, tone: C.green, side: "right", x: 1710, y: LY[0]!, dur: 4.8, delay: 0.5 },
  { id: "factoring", label: "Factoring", via: "Invoices submitted", icon: IconBankNote01, tone: C.green, side: "right", x: 1710, y: LY[1]!, dur: 5.2, delay: 1.8 },
  { id: "reports", label: "Reports & filings", via: "IFTA · P&L · payroll", icon: IconBarChart03, tone: C.violet, side: "right", x: 1710, y: LY[2]!, dur: 4.6, delay: 2.9 },
  { id: "team", label: "Team & owner", via: "Alerts · owner app", icon: IconBell, tone: C.red, side: "right", x: 1710, y: LY[3]!, dur: 5.0, delay: 3.8 },
];
const MODULES: [string, Icon][] = [
  ["Dispatch", IconRoute], ["Safety", IconShieldTick], ["HR & hiring", IconUsers01],
  ["Accounting", IconBankNote01], ["Fleet", IconTruck01], ["AI assistant", IconCpuChip01],
];
const HUB = { x: 960, y: 508 };

function NodeCard({ n, r }: { n: Node; r: RefObject<HTMLDivElement | null> }) {
  const Ico = n.icon;
  return (
    <div className={`cn-node ${n.side}`} style={{ left: n.x, top: n.y }}>
      <div ref={r} className="cn-ico" style={{ color: n.tone }}><Ico /></div>
      <b>{n.label}</b>
      <span>{n.via}</span>
    </div>
  );
}

function Connect() {
  const box = useRef<HTMLDivElement>(null);
  const hub = useRef<HTMLDivElement>(null);
  const refs = NODES.map(() => useRef<HTMLDivElement>(null)); // fixed-length list: hook order is stable

  return (
    <section className="slide on connect">
      <div ref={box} className="cn-stage">
        {NODES.map((n, i) => (
          <AnimatedBeam
            key={n.id}
            containerRef={box}
            fromRef={refs[i]!}
            toRef={hub}
            curvature={n.side === "left" || n.side === "right" ? (n.y - HUB.y) * 0.3 : 0}
            duration={n.dur}
            delay={n.delay}
            reverse={n.side === "right"}
          />
        ))}
        {NODES.map((n, i) => <NodeCard key={n.id} n={n} r={refs[i]!} />)}

        <span className="cn-chip" style={{ left: 560, top: HUB.y }}>Both ways</span>
        <span className="cn-chip" style={{ left: 960, top: 300 }}>In</span>
        <span className="cn-chip" style={{ left: 1360, top: HUB.y }}>Out</span>

        <div ref={hub} className="cn-hub">
          <div className="cn-hub-top">
            <span className="cn-brand"><img src="/ref/logos/rooler_black.svg" alt="" />rooler</span>
            <span className="cn-one">One system</span>
          </div>
          <div className="cn-mods">
            {MODULES.map(([m, I]) => <div key={m} className="cn-mod"><I />{m}</div>)}
          </div>
        </div>
      </div>
    </section>
  );
}

export const CONNECT: SlideDef = {
  id: "s03-one-system", section: "intro", title: "One system", beats: 1,
  notes: [
    "In Rooler it's one system: drivers, brokers, candidates and your mailbox talk to it both ways; ELD, maps, FMCSA data and fuel cards flow in; QuickBooks, factoring, filings and your team get what comes out. Dispatch, safety, HR, accounting, fleet and the AI assistant all work on the same records. Let's walk through a day, starting where the money is — dispatch.",
  ],
  render: () => <Connect />,
};
