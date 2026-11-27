"use client";

import { useEffect } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import { DocumentReadResult, type ReadUploads } from "@/entities/safety";
import type { MvrExtractRead } from "@/shared/api/generated/models";
import type { MvrEntryFormValues } from "@/shared/schemas";
import { IconInfoCircle } from "@/shared/ui/icons";

import { mvrShownView, mvrSkippedView } from "../model/mvr-extract";

/**
 * What the read found, over the Enter MVR form on the Auto tab's review
 * step: the driver check ("differs" is a red box), the warnings, how many
 * convictions were read and the lines that weren't convictions. The file was
 * stored on the driver it was read for: when the form's driver is changed,
 * the stored file is let go (the form already dropped it and the read rows)
 * and the result gives way to a note.
 */
export function MvrReadResult({
  read,
  readFor,
  uploads,
}: {
  read: MvrExtractRead;
  /** The driver the MVR was read for. */
  readFor: string;
  uploads: ReadUploads;
}) {
  const { control } = useFormContext<MvrEntryFormValues>();
  const driverUuid = useWatch({ control, name: "driver_uuid" });
  const driverChanged = driverUuid !== readFor;

  useEffect(() => {
    if (driverChanged) uploads.discard();
  }, [driverChanged, uploads]);

  if (driverChanged) {
    return (
      <p className="w-full text-[13px]/5 text-label-secondary">
        The driver changed, so the MVR read for the other driver was taken off. Go back to read it
        for this driver, or finish the form by hand.
      </p>
    );
  }

  const lines = read.convictions?.length ?? 0;
  const skipped = mvrSkippedView(read.skipped, read.skipped_lines);

  return (
    <div className="w-full">
      <DocumentReadResult
        check={read.driver_check}
        noun="MVR"
        warnings={read.warnings}
        summary={
          lines > 0
            ? `Read ${lines} ${lines === 1 ? "conviction" : "convictions"} from the MVR.`
            : "No convictions on the MVR."
        }
      >
        {skipped ? (
          <div className="flex items-start gap-2">
            <IconInfoCircle className="mt-0.5 size-4 shrink-0 text-label-tertiary" aria-hidden />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-[13px]/5 text-label-secondary">{skipped.heading}</p>
              {skipped.lines.length > 0 ? (
                <ul className="flex flex-col gap-1">
                  {skipped.lines.map((line, index) => (
                    <li key={`${line.text}-${index}`} className="text-[13px]/5">
                      <p className="text-label">{line.text}</p>
                      <p className="text-label-secondary">{line.detail}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        ) : null}
      </DocumentReadResult>
    </div>
  );
}

/**
 * What the MVR says about the license (`shown`), next to the checks — to help
 * the person tick them. It never ticks anything (counsel Q8).
 */
export function MvrShownPanel({ shown }: { shown: MvrExtractRead["shown"] }) {
  const view = mvrShownView(shown);
  if (view.facts.length === 0 && view.withdrawals.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface-secondary p-3">
      <p className="text-[13px]/5 font-semibold text-label">What the MVR shows</p>
      {view.facts.length > 0 ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[13px]/5">
          {view.facts.map((fact) => (
            <div key={fact.label} className="contents">
              <dt className="text-label-secondary">{fact.label}</dt>
              <dd className="text-label">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div className="flex flex-col gap-0.5">
        <p className="text-[13px]/5 text-label-secondary">Withdrawals</p>
        {view.withdrawals.length > 0 ? (
          <ul className="flex list-disc flex-col gap-0.5 pl-5 text-[13px]/5 text-label">
            {view.withdrawals.map((line, index) => (
              <li key={`${line}-${index}`}>{line}</li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px]/5 text-label">None listed</p>
        )}
      </div>
      <p className="text-[13px]/5 text-label-tertiary">
        Rooler never ticks the checks. Compare them with the MVR yourself.
      </p>
    </div>
  );
}
