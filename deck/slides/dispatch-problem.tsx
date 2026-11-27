"use client";
/**
 * Dispatch opens with the problem: most TMS force dispatchers into the
 * vendor's workflow, so the real work — email, tracking, driver chats, the
 * road, closing loads for invoice — happens between windows. Tools are shown
 * by their real logos (public/tools). Beat 1 turns to the solution.
 */
import type { ComponentType, SVGProps } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { IconAlertTriangle, IconFile06, IconFuel, IconShieldTick } from "@/shared/ui/icons/untitled-icons";
import { Head, img, Marks } from "./kit";

const T = (f: string) => img(`/tools/${f}`);
type Icon = ComponentType<SVGProps<SVGSVGElement>>;
type Step = { time: string; logos?: string[]; icon?: Icon; tone?: string; what: string; detail: string; where: string };

const DAY: Step[] = [
  { time: "07:40", logos: [T("gmail.svg"), T("outlook.svg")], what: "Rate con from the broker", detail: "Read the email, type the load into the TMS", where: "Email" },
  { time: "08:20", logos: [T("telegram.svg")], what: "“Stuck at the shipper, 2h”", detail: "Driver writes in a chat; the load gets updated by hand", where: "Messenger" },
  { time: "09:10", logos: [T("samsara.svg")], what: "Where is the truck?", detail: "Open the ELD portal, then call the driver anyway", where: "ELD portal" },
  { time: "11:30", icon: IconFuel, tone: "var(--fuel)", what: "Fuel stop on the road", detail: "Which station, how many gallons, at what price", where: "Phone call" },
  { time: "13:05", icon: IconShieldTick, tone: "var(--safety)", what: "Roadside inspection", detail: "Tell safety, find the report, fix the defect", where: "Text · email" },
  { time: "15:45", icon: IconFile06, tone: "var(--blue)", what: "Delivered — where's the BOL?", detail: "Chase the photo before the load can close", where: "Messenger" },
  { time: "17:30", logos: [T("excel.svg"), T("quickbooks.svg")], what: "Close the load for invoice", detail: "Retype it again for billing and settlements", where: "Another system" },
];

export const DISPATCH_PROBLEM: SlideDef = {
  id: "s04a-dispatch-problem", section: "dispatch", title: "The dispatcher's day today", beats: 2,
  notes: [
    "Most TMS make the dispatcher work the way the software was built — not the way a dispatcher's day actually goes. So the real work happens between the windows: the rate con in email, the driver in a chat, the truck in the ELD portal, fuel and inspections on the phone, the BOL in a photo, and the invoice in yet another system.",
    "Rooler is built the other way round — around the dispatcher's day. Here's what that looks like.",
  ],
  render: ({ beat }) => (
    <section className="slide on dp">
      <Marks />
      <div className="dp-left">
        <Head sec="dispatch" title="Built for the software, not the dispatcher" />
        <p className="dp-lead">
          Most TMS force your team into the vendor's workflow. The real work — email, tracking, driver chats,
          the road, closing loads for invoice — happens between the windows.
        </p>
        <div className="dp-stat">
          <div><b>7</b><span>hand-offs for one load</span></div>
          <div><b>5</b><span>different places</span></div>
        </div>
        <div className={`dp-turn${beat ? " on" : ""}`}>
          <span>Rooler is built the other way round —</span>
          <b>around the dispatcher's day.</b>
        </div>
      </div>

      <div className="dp-day">
        <div className="dp-rail" />
        {DAY.map((s) => {
          const Ico = s.icon;
          return (
            <div key={s.time} className="dp-step">
              <span className="dp-time">{s.time}</span>
              <span className="dp-dot" />
              <div className="dp-card">
                <div className="dp-logos">
                  {s.logos?.map((l) => <img key={l} src={l} alt="" />)}
                  {Ico && <span className="dp-ico" style={{ color: s.tone }}><Ico /></span>}
                </div>
                <div className="dp-text">
                  <b>{s.what}</b>
                  <span>{s.detail}</span>
                </div>
                <span className="dp-where"><IconAlertTriangle />{s.where}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  ),
};
