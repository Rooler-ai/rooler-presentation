"use client";

import type { MvrEntryRead } from "@/shared/api/generated/models";
import type { MvrConvictionRowValues } from "@/shared/schemas";
import { ScopedLink } from "@/shared/ui";
import { IconAlertTriangle, IconCheckCircle } from "@/shared/ui/icons";

import { mvrConvictionCaption, mvrResultSummary } from "../model/mvr-entry";

const LINK_CLASS = "font-medium text-accent-blue underline-offset-2 hover:underline";

/**
 * What the MVR entry did (handoff safety 14 §4), shown in the dialog after
 * saving: per conviction "Matched to ticket", "New ticket" or "Possible
 * duplicate of …" with a link to each ticket; the likely disqualification
 * the count opened; the holds a clean MVR released (`released`) or the
 * letter releases an MVR showing the license not valid undid (`reheld`).
 */
export function MvrResultSummary({
  result,
  convictions,
}: {
  result: MvrEntryRead;
  /** The conviction rows as submitted — the response rows point at them by `index`. */
  convictions: readonly MvrConvictionRowValues[];
}) {
  const summary = mvrResultSummary(result);

  return (
    <div className="flex flex-col gap-3">
      {summary.disqualificationHref ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-accent-red/30 bg-accent-red/10 px-3.5 py-3"
        >
          <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-red" />
          <p className="text-[13px]/5 text-label">
            The count now holds this driver from dispatch.{" "}
            <ScopedLink href={summary.disqualificationHref} className={LINK_CLASS}>
              Likely CDL disqualification
            </ScopedLink>
          </p>
        </div>
      ) : null}

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-label">Convictions</h3>
        {summary.rows.length === 0 ? (
          <p className="text-[13px]/5 text-label-secondary">No convictions were on this MVR.</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {summary.rows.map((row) => {
              const caption =
                mvrConvictionCaption(convictions[row.index]) ?? `Conviction ${row.index + 1}`;
              return (
                <li key={row.index} className="flex flex-col gap-0.5 px-3.5 py-2.5">
                  <span className="truncate text-[13px]/5 font-medium text-label">{caption}</span>
                  <span className="text-[13px]/5 text-label-secondary">
                    {row.result === "possible_duplicate" ? (
                      <>
                        <ScopedLink href={row.ticketHref} className={LINK_CLASS}>
                          New ticket
                        </ScopedLink>
                        {" — "}
                        {row.label}{" "}
                        {row.duplicateOfHref ? (
                          <ScopedLink href={row.duplicateOfHref} className={LINK_CLASS}>
                            an existing ticket
                          </ScopedLink>
                        ) : (
                          "an existing ticket"
                        )}
                        . It doesn&apos;t count until someone checks it.
                      </>
                    ) : (
                      <>
                        {row.label}:{" "}
                        <ScopedLink href={row.ticketHref} className={LINK_CLASS}>
                          Open the ticket
                        </ScopedLink>
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {summary.released.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-label">
            <IconCheckCircle className="size-4 text-accent-green" /> Holds released
          </h3>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px]/5 text-label">
            {summary.released.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* cdl_valid false: releases made on a state letter before this MVR stand no more. */}
      {summary.reheld.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-label">
            <IconAlertTriangle className="size-4 text-accent-red" /> Held again
          </h3>
          <p className="text-[13px]/5 text-label-secondary">
            This MVR doesn&apos;t show the license valid, so these releases on a state letter no
            longer stand. The driver is held from dispatch again.
          </p>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px]/5 text-label">
            {summary.reheld.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
