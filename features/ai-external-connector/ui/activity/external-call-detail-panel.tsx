"use client";

import type { ExternalToolCallRead } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { InfoGridPanel, type InfoGridItem } from "@/shared/ui";
import { IconMessageTextSquare, IconSettings01, IconTool01 } from "@/shared/ui/icons";

import {
  externalCallArgumentRows,
  externalCallVia,
  externalToolLabel,
  formatCallDuration,
} from "../../model/calls";
import { CallFrom, CallOutcomeBadge, CallTypeBadge } from "./external-call-cells";

/**
 * One tool call in the side drawer (spec §3.4): every column, plus how the
 * tool was reached, its arguments and the result / reason. Arguments and the
 * message are user / model text — rendered as plain text nodes only, never as
 * HTML or markdown.
 */
export function ExternalCallDetailPanel({ call }: { call: ExternalToolCallRead }) {
  const callItems: InfoGridItem[] = [
    { label: "When", value: formatDateTime(call.created_at) },
    { label: "Person", value: call.user_name },
    { label: "From", value: <CallFrom call={call} /> },
    { label: "Action", value: externalToolLabel(call.tool) },
    { label: "Type", value: <CallTypeBadge call={call} /> },
    { label: "Result", value: <CallOutcomeBadge outcome={call.outcome} /> },
    { label: "Time", value: formatCallDuration(call.duration_ms) },
    { label: "Via", value: externalCallVia(call.via) },
  ];

  const argumentRows = externalCallArgumentRows(call.arguments);

  return (
    <div className="flex flex-col gap-4 px-4 pb-4">
      <header className="flex flex-col gap-2 pr-10">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="truncate text-xl/7 font-semibold text-label">
            {externalToolLabel(call.tool)}
          </h2>
          <CallOutcomeBadge outcome={call.outcome} />
        </div>
        <p className="font-mono text-xs/4 break-all text-label-tertiary">{call.tool}</p>
      </header>

      <InfoGridPanel icon={IconTool01} title="Call" items={callItems} />

      <section className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line">
        <PanelStrip icon={IconSettings01} title="Arguments" />
        {argumentRows.length === 0 ? (
          <p className="px-3 py-2.5 text-sm/5 text-label-tertiary">No arguments.</p>
        ) : (
          <dl className="flex flex-col divide-y divide-line">
            {argumentRows.map((row) => (
              <div key={row.key} className="flex flex-col gap-1 px-3 py-2.5">
                <dt className="font-mono text-xs/4 break-all text-label-secondary">{row.key}</dt>
                <dd className="min-w-0 text-sm/5 text-label">
                  {row.nested ? (
                    <pre className="font-mono text-xs/5 break-words whitespace-pre-wrap">
                      {row.value}
                    </pre>
                  ) : (
                    <span className="break-words whitespace-pre-wrap">{row.value}</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line">
        <PanelStrip icon={IconMessageTextSquare} title="Result / reason" />
        {call.message ? (
          <p className="px-3 py-2.5 text-sm/5 break-words whitespace-pre-wrap text-label">
            {call.message}
          </p>
        ) : (
          <p className="px-3 py-2.5 text-sm/5 text-label-tertiary">No message.</p>
        )}
      </section>
    </div>
  );
}

/** The grey title strip of an `InfoGridPanel`, for the two free-form blocks. */
function PanelStrip({ icon: Icon, title }: { icon: typeof IconTool01; title: string }) {
  return (
    <div className="flex min-h-[46px] items-center gap-2 bg-surface-card px-3 py-1">
      <Icon className="size-5 shrink-0 text-label" aria-hidden="true" />
      <h3 className="truncate text-base/[22px] font-semibold text-label">{title}</h3>
    </div>
  );
}
