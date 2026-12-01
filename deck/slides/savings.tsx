"use client";
/**
 * Before the close: what a 100-truck carrier pays today for the tools Rooler replaces, and what
 * Rooler gives back in a year. Beat 0 the stack, row by row, to a yearly total; beat 1 the value.
 *
 * SOURCES (checked 2026-11-30; no vendor publishes a 100-truck price, so the stack is a range, "est.")
 * UPDATED 2026-11-30 from the user: Datatruck $20/truck/mo, FleetMule $16/truck/mo, Call2Action $16/truck/mo
 *   (assumed the same rate; confirm). Value now: fuel 3% × $1.5M/month × 12 = $540K (the user's figure for a
 *   100-truck fleet; ATRI's average would be ~$4.1M a year); 5 drivers ×
 *   ~$12K (newer survey $12,799) = $60K; tools = the stack, $74.9K gross. Earlier estimates below:
 * TMS $800–1,500/mo: QuickManage $599/mo for 41–60 trucks, custom above (quickmanage.ai/pricing);
 *   Datatruck $499/mo for 26–40, custom above (datatruck.io/blog/per-truck-vs-flat-rate-tms-pricing-what-carriers-pay).
 *   Extrapolated at ~$10–15/truck, add-ons (AI dispatcher, EDI) not counted.
 * Fleetio $400–1,000/mo: $4 / $7 / $10 per vehicle a month (fleetio.com/pricing).
 * Recruiting $300–2,500/mo: Tenstreet and Call2Action quote only; third-party range (softwarefinder.com, weak).
 * Safety & DQ $500–1,200/mo: FleetMule publishes no price; DOTDriverFiles $5–7/driver (Capterra) as a proxy.
 * QuickBooks Online $140–340/mo: Plus / Advanced list price (quickbooks.intuit.com/pricing).
 * ELD (Samsara / Motive) is kept — Rooler connects to it — so it isn't counted.
 * Value: fuel 1.5% (assumption, under the fuel-plan vendors' 1.7–3.1%) × $41,450 fuel per truck a year
 *   (ATRI 2025: $0.482/mi × 85,991 mi) × 100 = $62K. Drivers: 3 fewer quits (assumption) × $8,234
 *   (UGPTI/NDSU; newer survey $12,799) = $25K. Tools: the low end of the stack, $26K (gross, before
 *   Rooler's own subscription). Bridge strike: Illinois DOT ~$400K repair per incident (ttnews.com, 2021).
 */
import { useEffect, useState } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { Fuel, ShieldAlert, UserCheck, Layers } from "lucide-react";
import { img, Marks } from "./kit";

const T = (f: string) => img(`/tools/${f}`);
// per month at 100 trucks: Datatruck $20/truck, Call2Action and FleetMule $16/truck (the user's figures),
// Fleetio Professional $7/vehicle, QuickBooks Online Advanced $340 flat
const STACK = [
  { what: "TMS", who: "Datatruck · $20 per truck", logos: [T("datatruck.svg")], mo: 2000 },
  { what: "Recruiting", who: "Call2Action · $16 per truck", logos: [T("call2action.svg")], mo: 1600 },
  { what: "Safety & DQ files", who: "FleetMule · $16 per truck", logos: [T("fleetmule.svg")], mo: 1600 },
  { what: "Maintenance", who: "Fleetio · $7 per truck", logos: [T("fleetio.svg")], mo: 700 },
];
const YEAR = STACK.reduce((s, r) => s + r.mo, 0) * 12; // $70,800 (QuickBooks stays: Rooler exports to it)
const VALUE = [
  { icon: Fuel, what: "Fuel plan followed", how: "3% of ~$1.5M a month in fuel", amt: 540000 },
  { icon: UserCheck, what: "5 drivers kept", how: "~$12K to replace each one who quits", amt: 60000 },
  { icon: Layers, what: "4 tools replaced", how: "the stack above, every year", amt: Math.round(YEAR / 1000) * 1000 },
];
const TOTAL = VALUE.reduce((s, v) => s + v.amt, 0);
const k = (n: number) => `$${Math.round(n / 1000)}K`;
const money = (n: number) => `$${n.toLocaleString("en-US")}`;

function useCount(to: number, on: boolean, ms = 1400) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!on) { setV(0); return; }
    let raf = 0; let t0 = 0;
    const tick = (now: number) => {
      if (!t0) t0 = now;
      const t = Math.min(1, (now - t0) / ms);
      setV(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    const id = setTimeout(() => { raf = requestAnimationFrame(tick); }, 500);
    return () => { clearTimeout(id); cancelAnimationFrame(raf); };
  }, [to, on, ms]);
  return v;
}

function Scene({ beat }: { beat: number }) {
  const total = useCount(TOTAL, beat === 1, 1800);
  return (
    <section className="slide on">
      <Marks />
      <div className="score-head">
        <div className="eyebrow"><i className="dash" style={{ background: "var(--blue)" }} />The math</div>
        <h2 className="display">What it&apos;s worth at 100 trucks</h2>
        <div className="steps">
          <div className={beat === 0 ? "on" : ""}>What you pay today for four tools</div>
          <div className={beat === 1 ? "on" : ""}>What Rooler gives back in a year</div>
        </div>
      </div>
      <div className={`sv-stage b${beat}`}>
        <div className="sv-card sv-stack">
          <div className="sv-h"><span>Your stack today</span><em>100 trucks · per month</em></div>
          {STACK.map((r, i) => (
            <div key={r.what} className="sv-row" style={{ animationDelay: `${0.25 + i * 0.22}s` }}>
              <span className="sv-logos">{r.logos.map((l) => <img key={l} src={l} alt="" />)}</span>
              <span className="sv-what"><b>{r.what}</b><i>{r.who}</i></span>
              <span className="sv-amt">{money(r.mo)}</span>
            </div>
          ))}
          <div className="sv-total" style={{ animationDelay: "1.5s" }}>
            <span>A year</span><b>{money(YEAR)}</b>
          </div>
          <div className="sv-kept">Your ELD and QuickBooks stay — Rooler connects to them.</div>
        </div>
        <div className="sv-card sv-value">
          <div className="sv-h"><span>What Rooler gives back</span><em>every year</em></div>
          {VALUE.map((v, i) => (
            <div key={v.what} className="sv-row" style={{ animationDelay: `${0.3 + i * 0.3}s` }}>
              <span className="sv-ico"><v.icon /></span>
              <span className="sv-what"><b>{v.what}</b><i>{v.how}</i></span>
              <span className="sv-amt plus">+{k(v.amt)}</span>
            </div>
          ))}
          <div className="sv-grand">
            <em>Back every year</em><b>{money(total)}</b>
          </div>
          <div className="sv-risk" style={{ animationDelay: "2.4s" }}><ShieldAlert />And one bridge strike avoided can save hundreds of thousands of dollars</div>
        </div>
      </div>
    </section>
  );
}

export const SAVINGS: SlideDef = {
  id: "savings", section: "close", title: "What it's worth at 100 trucks", beats: 2,
  notes: [
    "Take a carrier at 100 trucks. Today that's four separate tools — Datatruck at $20 a truck, Call2Action and FleetMule at $16 a truck each, and Fleetio — about $5,900 a month, close to $71K a year. Your ELD and QuickBooks stay; Rooler connects to them.",
    "And here's what comes back. A 100-truck fleet burns around $1.5 million in fuel a month — $18 million a year. Follow the fuel plan and save 3%, that's $540K. Keep five drivers who would have quit — $60K. Drop the four tools — $71K. That's about $670K a year, and one avoided bridge strike can save hundreds of thousands on its own.",
  ],

  render: ({ beat }) => <Scene beat={beat} />,
};
