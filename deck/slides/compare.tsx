"use client";
/**
 * Close — Rooler next to the tools slide 2 names (deck/slides/mosaic.tsx).
 * Rooler's column is what the deck itself shows. Competitor cells come only from
 * the vendors' own sites and docs, checked 2026-11-29; the full table with
 * evidence quotes and caveats is docs/comparison-sources.md.
 * ✓ = native · Partial = limited, add-on, via a partner, or announced · — = not
 * offered / out of scope by the vendor's own pages. Grouped columns (TMS, ELD)
 * show the stronger of the two vendors.
 *
 * SOURCES (row → cell: URL)
 * DT = https://support.datatruck.io/hc/en-us/articles/   QM = https://www.quickmanage.ai/
 * FM = https://fleetmule.com   C2A = https://call2action.ai   QBO = https://quickbooks.intuit.com
 * 1 Blocks dispatch: TMS P DT44016652673427 (manual "On Hold", warnings) · Fleetio P
 *   https://updates.fleetio.com/new-integration-beyondtrucks-22JCRq · FleetMule — FM/guides/dot-compliance-software-for-small-fleets
 *   · ELD P https://www.gomotive.com/blog/ai-powered-workforce-management/ (blocks going on duty),
 *   https://www.samsara.com/blog/qualifications-management (alerts) · C2A — C2A/comparisons/call2action-vs-tenstreet · QB — QBO/payroll/
 * 2 Route, fuel plan, trip: TMS P DT57516597989779 (fuel cost estimate), DT45453040990227 (trip via Telegram) · Fleetio —
 *   (BeyondTrucks post above; no route/fuel planning) · FleetMule — FM/guides/dot-compliance-software-for-small-fleets
 *   · ELD ✓ https://www.samsara.com/products/telematics/commercial-navigation · C2A — (as row 1) · QB — QBO/payroll/
 * 3 Invoicing & reconciliation: TMS ✓ DT40199212684179 · Fleetio P https://help.fleetio.com/en_US/work-orders-quoting-and-invoicing
 *   · FleetMule — (guide above) · ELD P https://marketplace.gomotive.com/app/truckbase, https://www.samsara.com/resources/marketplace/kamion (TMS partners) · C2A — C2A/platform
 *   · QB ✓ https://quickbooks.intuit.com/learn-support/en-us/help-article/invoicing/take-process-payments-quickbooks-online/L2vHwwVmh_US_en_US
 * 4 Settlements & O/O statements: TMS ✓ DT40199214225043, QM/finq · Fleetio P (BeyondTrucks post) · FleetMule — FM
 *   · ELD P https://developers.samsara.com/docs/payroll-guide (payroll export) · C2A — C2A/platform · QB P QBO/payroll/
 * 5 Hiring pipeline + AI calls: TMS P DT53224437807507 (Tenstreet), DT44756133061267 (AI calls drivers/brokers only)
 *   · Fleetio — (Fleetio Go listing / help.fleetio.com, nothing found) · FleetMule P FM (ATS; applicant calls unverified)
 *   · ELD — https://gomotive.com/llms.txt (no recruiting product), samsara.com searches
 *   · C2A ✓ C2A · QB — QBO/payroll/
 * 6 Consents, DOT app, e-sign: TMS P DT53224437807507 · Fleetio — · FleetMule ✓ FM (consents, MVR/PSP, Clearinghouse, MuleSign)
 *   · ELD P https://www.gomotive.com/blog/driver-qualification-file/ (MVR) · C2A P C2A/how-driver-screening-works · QB — QBO/payroll/
 * 7 Compliance & inspections: TMS ✓ DT53047512725651, DT53047322769683 · Fleetio P
 *   https://help.fleetio.com/en_US/contacts-users-vendors/contact-renewal-reminders · FleetMule ✓ FM
 *   · ELD ✓ https://www.gomotive.com/products/fleet-compliance/ · C2A P C2A/driver-screening (pre-hire) · QB — QBO/payroll/
 * 8 Claims, crashes, DataQ: TMS P DT43947738431123, DT53047322769683 (DataQ yes/no field only) · Fleetio P
 *   https://help.fleetio.com/en_US/maintenance/accident-management · FleetMule ✓ FM, FM/guides/dataq-challenge
 *   · ELD P https://www.gomotive.com/products/accident-management/ · C2A — C2A/platform · QB — QBO/payroll/
 * 9 Pre-trip, issues, maintenance, WOs: TMS ✓ DT42100784141971, DT55242382031123 · Fleetio ✓
 *   https://apps.apple.com/us/app/fleetio-go-fleet-management/id1100421418 · FleetMule P FM · ELD ✓
 *   https://www.samsara.com/products/telematics/fleet-maintenance, https://www.gomotive.com/products/maintenance/ · C2A — C2A/platform · QB — QBO/payroll/
 * 10 AI that acts, with approval: TMS ✓ DT42216905586707, QM/platform/qm-pilot · Fleetio P
 *   https://updates.fleetio.com/keep-maintenance-moving-with-ai-assisted-approvals-4GiHAc · FleetMule ✓ FM
 *   · ELD P https://www.gomotive.com/blog/ai-assistant-atlas/ (acts; approval not documented),
 *   https://www.samsara.com/company/news/press-releases/agent-studio · C2A P C2A/mcp-connector
 *   · QB ✓ QBO/accounting-agent/, https://quickbooks.intuit.com/learn-support/en-us/help-article/intuit-assist/get-started-payments-agent/L0FyKj9NL_US_en_US
 * 11 One login, every module: TMS P DT40199266670995 (hiring via Tenstreet) · Fleetio — (fleet only; dispatch/accounting via BeyondTrucks post above) · FleetMule — FM (safety + hiring)
 *   · ELD P samsara.com/blog/qualifications-management, gomotive.com/products/fleet-dispatch-workflow/ · C2A — C2A/platform · QB — QBO/payroll/
 * 12 Driver app: TMS ✓ https://datatruck.io/mobile-app · Fleetio ✓ (App Store above) · FleetMule P FM (Telegram/SMS, no app found)
 *   · ELD ✓ samsara.com/products/telematics/commercial-navigation · C2A — C2A/comparisons/call2action-vs-tenstreet · QB P QBO/payroll/
 * 13 Open to ChatGPT & Claude: TMS P QM/mcp ("coming soon") · Fleetio ✓ https://help.fleetio.com/en_US/integrations/fleetio-mcp-server
 *   · FleetMule — FM (nothing found) · ELD ✓ https://developers.samsara.com/docs/mcp · C2A ✓ C2A/mcp-connector
 *   · QB ✓ https://www.intuit.com/blog/news-social/intuit-apps-launch-chatgpt/,
 *   https://quickbooks.intuit.com/learn-support/en-us/help-article/accounting-bookkeeping/use-quickbooks-connector-claude/L3YBlo6Ht_US_en_US
 */
import type { SlideDef } from "@/deck/engine/types";
import { CircleCheck, Minus } from "lucide-react";
import { Head, img, Marks } from "./kit";

const T = (f: string) => img(`/tools/${f}`);
const ROOLER = img("/ref/logos/rooler_black.svg");

type Mark = "y" | "p" | "n"; // ✓ · Partial · —
type Col = { name: string; kind: string; logos: { src: string; h: number; alt: string }[] };
const COLS: Col[] = [
  { name: "TMS", kind: "TMS", logos: [{ src: T("datatruck.svg"), h: 17, alt: "Datatruck" }, { src: T("quickmanage-logo.png"), h: 15, alt: "QuickManage" }] },
  { name: "Fleetio", kind: "Maintenance", logos: [{ src: T("fleetio.svg"), h: 28, alt: "Fleetio" }] },
  { name: "FleetMule", kind: "Safety", logos: [{ src: T("fleetmule.svg"), h: 18, alt: "FleetMule" }] },
  { name: "ELD", kind: "ELD & tracking", logos: [{ src: T("samsara.svg"), h: 17, alt: "Samsara" }, { src: T("motive.svg"), h: 18, alt: "Motive" }] },
  { name: "Call2Action", kind: "AI recruiting", logos: [{ src: T("call2action.svg"), h: 48, alt: "Call2Action" }] },
  { name: "QuickBooks", kind: "Accounting", logos: [{ src: T("quickbooks.svg"), h: 40, alt: "QuickBooks" }] },
];

type Row = { t: string; m: Mark[] };
type Group = { mod: string; color: string; rows: Row[] };
//                         TMS   Fleetio FleetMule ELD  C2A  QB
const GROUPS: Group[] = [
  { mod: "Dispatch", color: "var(--blue)", rows: [
    { t: "Blocks dispatch on HR, safety, fleet rules", m: ["p", "p", "n", "p", "n", "n"] },
    { t: "Route, fuel plan, trip sent to the driver", m: ["p", "n", "n", "y", "n", "n"] },
  ] },
  { mod: "Accounting", color: "var(--fuel)", rows: [
    { t: "Invoicing and payment reconciliation", m: ["y", "p", "n", "p", "n", "y"] },
    { t: "Driver settlements, O/O statements", m: ["y", "p", "n", "p", "n", "p"] },
  ] },
  { mod: "Hiring & HR", color: "var(--hr)", rows: [
    { t: "Hiring pipeline, AI calls to applicants", m: ["p", "n", "p", "n", "y", "n"] },
    { t: "Consents, DOT application, e-sign", m: ["p", "n", "y", "p", "p", "n"] },
  ] },
  { mod: "Safety", color: "var(--safety)", rows: [
    { t: "Compliance and roadside inspections", m: ["y", "p", "y", "y", "p", "n"] },
    { t: "Claims, crashes and DataQ disputes", m: ["p", "p", "y", "p", "n", "n"] },
  ] },
  { mod: "Fleet", color: "var(--fleet)", rows: [
    { t: "Pre-trip, issues, maintenance, work orders", m: ["y", "y", "p", "y", "n", "n"] },
  ] },
  { mod: "AI", color: "var(--ai)", rows: [
    { t: "AI that does the work, with your approval", m: ["y", "p", "y", "p", "p", "y"] },
  ] },
  { mod: "Platform", color: "var(--text-2)", rows: [
    { t: "One login, one record for every module", m: ["p", "n", "n", "p", "n", "n"] },
    { t: "Driver app", m: ["y", "y", "p", "y", "n", "p"] },
    { t: "Open to ChatGPT and Claude", m: ["p", "y", "n", "y", "y", "y"] },
  ] },
];
/** Which groups show on each beat. */
const BEAT_GROUPS = [2, 4, GROUPS.length];
/** Each row's place among the rows that appear on the same beat — one stagger per beat. */
const ORDER = GROUPS.map((g, gi) => {
  const first = BEAT_GROUPS.findIndex((n) => n > gi);
  const start = first ? BEAT_GROUPS[first - 1]! : 0;
  const before = GROUPS.slice(start, gi).reduce((n, x) => n + x.rows.length, 0);
  return g.rows.map((_, ri) => before + ri);
});

const Cell = ({ m }: { m: Mark }) =>
  m === "y" ? <CircleCheck className="cmp-y" aria-label="Yes" />
  : m === "p" ? <span className="cmp-p">Partial</span>
  : <Minus className="cmp-n" aria-label="No" />;

function Compare({ beat, active }: { beat: number; active: boolean }) {
  const shown = BEAT_GROUPS[Math.min(beat, BEAT_GROUPS.length - 1)]!;
  return (
    <section className="slide on cmp">
      <Marks />
      <Head sec="close" title="Rooler vs. your stack" />
      <div className="cmp-table">
        <div className="cmp-rooler" />
        <div className="cmp-row cmp-headrow">
          <span className="cmp-mod" />
          <span className="cmp-cap" />
          <span className="cmp-c cmp-rc"><img src={ROOLER} alt="" className="cmp-rmark" />Rooler</span>
          {COLS.map((c) => (
            <span key={c.name} className="cmp-c cmp-hc">
              <span className="cmp-logos">{c.logos.map((l) => <img key={l.alt} src={l.src} alt={l.alt} style={{ height: l.h }} />)}</span>
              <span className="cmp-kind">{c.kind}</span>
            </span>
          ))}
        </div>
        {GROUPS.map((g, gi) => (
          <div key={g.mod} className="cmp-group" style={{ visibility: gi < shown ? "visible" : "hidden" }}>
            <span className="cmp-mod"><i style={{ background: g.color }} />{g.mod}</span>
            <div className="cmp-rows">
              {g.rows.map((r, ri) => (
                <div key={r.t} className="cmp-row">
                  <span className="cmp-cap">{r.t}</span>
                  <span className="cmp-c cmp-rc">
                    <CircleCheck className={`cmp-y cmp-tick${active && gi < shown ? " on" : ""}`} style={{ animationDelay: `${ORDER[gi]![ri]! * 90}ms` }} aria-label="Yes" />
                  </span>
                  {r.m.map((m, k) => <span key={COLS[k]!.name} className="cmp-c"><Cell m={m} /></span>)}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="cmp-foot" style={{ visibility: beat >= BEAT_GROUPS.length - 1 ? "visible" : "hidden" }}>
        <p className="cmp-line">Seven tools and seven logins — or one Rooler.</p>
        <p className="cmp-note">Grouped columns show the stronger of the two vendors. Partial = limited, add-on, via a partner or announced. Sources: the vendors&apos; own sites and docs, Nov 2026.</p>
      </div>
    </section>
  );
}

export const COMPARE: SlideDef = {
  id: "compare", section: "close", title: "Rooler vs. your stack", beats: BEAT_GROUPS.length,
  notes: [
    "Here's Rooler next to the tools from the start of the talk — each from the vendor's own site. Dispatch: Rooler checks HR, safety and fleet rules the moment you assign the load, then builds the fuel plan and sends the trip. Accounting runs on those same loads.",
    "Hiring and safety: the AI calls every applicant, consents and the DOT application are signed on the phone, and claims, crashes and DataQ disputes are pushed to the finish. Today that's a recruiting tool and a safety tool, with their own logins.",
    "Fleet, Riley and the platform: pre-trips to work orders, an AI that asks before it acts, one login and one record, the driver app — and open to ChatGPT and Claude. Seven tools and seven logins — or one Rooler.",
  ],
  render: ({ beat, active }) => <Compare beat={beat} active={active} />,
};
