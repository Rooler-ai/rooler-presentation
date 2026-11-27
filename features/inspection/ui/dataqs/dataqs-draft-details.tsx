import type { ReactNode } from "react";

import type { DataQsDraft } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { IconAlertTriangle, IconFlag02 } from "@/shared/ui/icons";

import { dataqsGroundsLabel, onFmcsaRecordText } from "../../lib/dataqs";

const dash = (value: string | number | null | undefined): string =>
  value === null || value === undefined || String(value).trim() === "" ? "—" : String(value);

/**
 * The draft Rooler wrote (§33): our record against FMCSA's, the contested
 * violations and whether FMCSA lists them, where the two disagree, warnings
 * and hints, the grounds the records support and the correction asked for.
 */
export function DataQsDraftDetails({ draft }: { draft: DataQsDraft }) {
  const record = draft.record ?? {};
  const contested = draft.contested_violations ?? [];
  const usdotDiffers =
    record.usdot_on_record != null &&
    record.company_usdot != null &&
    record.usdot_on_record !== record.company_usdot;

  return (
    <div className="flex flex-col gap-4">
      <Block title="Record">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <Fact label="Report" value={dash(record.report_number)} />
          <Fact label="State" value={dash(record.report_state)} />
          <Fact label="Date" value={formatDate(record.inspection_date ?? record.crash_date)} />
          <Fact
            label="Level"
            value={record.inspection_level ? `Level ${record.inspection_level}` : "—"}
          />
          <Fact label="Location" value={dash(record.location)} />
          <Fact
            label="FMCSA ID"
            value={dash(record.fmcsa_inspection_id ?? record.fmcsa_crash_id)}
          />
          <Fact label="Our USDOT" value={dash(record.company_usdot)} />
          <Fact
            label="On record"
            value={dash(record.usdot_on_record)}
            tone={usdotDiffers ? "bad" : undefined}
          />
        </dl>
        <p className="text-xs/5 text-label-tertiary">
          {draft.fmcsa_record_found === false
            ? "FMCSA's record of this inspection wasn't found."
            : draft.fetched_at
              ? `FMCSA's record as of ${formatDateTime(draft.fetched_at)}.`
              : null}
        </p>
      </Block>

      <Block title="Contested violations">
        {contested.length === 0 ? (
          <p className="text-sm text-label-secondary">The whole inspection.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
            {contested.map((violation, index) => (
              <li key={violation.uuid ?? `${violation.fmcsa_code}-${index}`} className="px-3 py-2">
                <p className="text-sm font-semibold text-label">
                  {violation.code ?? violation.fmcsa_code ?? "—"}
                  {violation.unit ? (
                    <span className="ml-2 font-normal text-label-tertiary">
                      Unit {violation.unit}
                    </span>
                  ) : null}
                  {violation.out_of_service ? (
                    <span className="ml-2 font-medium text-accent-red">Out of service</span>
                  ) : null}
                </p>
                {violation.description ? (
                  <p className="text-sm text-label-secondary">{violation.description}</p>
                ) : null}
                <p className="text-xs/5 text-label-tertiary">
                  {[
                    onFmcsaRecordText(violation.on_fmcsa_record),
                    violation.citation_number ? `Citation ${violation.citation_number}` : null,
                    violation.court_outcome
                      ? `Court: ${violation.court_outcome.replaceAll("_", " ")}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Block>

      {draft.mismatches?.length ? (
        <Block title="Where our record and FMCSA's disagree">
          <Lines items={draft.mismatches} />
        </Block>
      ) : null}

      {draft.warnings?.length || draft.hints?.length ? (
        <div className="flex flex-col gap-1.5">
          {(draft.warnings ?? []).map((warning) => (
            <p key={`w-${warning}`} className="flex items-start gap-1.5 text-sm text-accent-orange">
              <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{warning}</span>
            </p>
          ))}
          {(draft.hints ?? []).map((hint) => (
            <p key={`h-${hint}`} className="flex items-start gap-1.5 text-sm text-label-secondary">
              <IconFlag02 className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{hint}</span>
            </p>
          ))}
        </div>
      ) : null}

      {draft.grounds_detected?.length ? (
        <Block title="What the records support">
          <ul className="flex flex-col gap-1 text-sm">
            {draft.grounds_detected.map((ground) => (
              <li key={ground.grounds}>
                <span className="font-medium text-label">{dataqsGroundsLabel(ground.grounds)}</span>
                <span className="text-label-secondary"> · {ground.reason}</span>
              </li>
            ))}
          </ul>
        </Block>
      ) : null}

      <Block title="Correction requested">
        <p className="text-sm whitespace-pre-line text-label">{dash(draft.correction_requested)}</p>
      </Block>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-sm font-semibold text-label">{title}</h3>
      {children}
    </div>
  );
}

function Lines({ items }: { items: readonly string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-0.5 pl-5 text-sm text-label">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function Fact({ label, value, tone }: { label: string; value: string; tone?: "bad" }) {
  return (
    <div className="flex min-w-0 gap-2">
      <dt className="w-20 shrink-0 text-label-tertiary">{label}</dt>
      <dd className={cn("min-w-0 truncate text-label", tone === "bad" && "text-accent-red")}>
        {value}
      </dd>
    </div>
  );
}
