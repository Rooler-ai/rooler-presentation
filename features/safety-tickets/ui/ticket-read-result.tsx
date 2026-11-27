"use client";

import { useEffect } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import { DocumentReadResult, type ReadUploads } from "@/entities/safety";
import type { CitationExtractRead } from "@/shared/api/generated/models";
import type { CitationFormValues } from "@/shared/schemas";
import { IconInfoCircle } from "@/shared/ui/icons";

import { disqKindLabel, seriousKindLabel, seriousnessLabel } from "../lib/citation-display";

/** Rooler's call on the charge, as information: the server works it out again on save. */
function SeriousnessCall({ read }: { read: CitationExtractRead }) {
  const call = [seriousnessLabel(read.seriousness), seriousKindLabel(read.serious_kind)]
    .filter(Boolean)
    .join(" · ");
  const disq = disqKindLabel(read.disq_kind);
  if (!call && !disq) return null;
  return (
    <div className="flex items-start gap-2">
      <IconInfoCircle className="mt-0.5 size-4 shrink-0 text-label-tertiary" aria-hidden />
      <p className="text-[13px]/5 text-label-secondary">
        {call ? (
          <>
            Rooler reads the charge as <span className="font-medium text-label">{call}</span>.
          </>
        ) : null}
        {disq ? (
          <>
            {" "}
            It may be a disqualifying offense:{" "}
            <span className="font-medium text-label">{disq}</span>.
          </>
        ) : null}{" "}
        This is worked out again when you save.
      </p>
    </div>
  );
}

/**
 * What the read found, over the New ticket form on the Auto tab's review
 * step: whether the ticket is this driver's (`driver_check` — "differs" is a
 * red box), the warnings, Rooler's seriousness call and how many fields were
 * filled. The photos were stored on the driver they were read for: when the
 * form's driver is changed, the stored files are let go (the form already
 * dropped the ticket photo) and the result gives way to a note.
 */
export function TicketReadResult({
  read,
  filled,
  readFor,
  uploads,
}: {
  read: CitationExtractRead;
  filled: number;
  /** The driver the photos were read for. */
  readFor: string;
  uploads: ReadUploads;
}) {
  const { control } = useFormContext<CitationFormValues>();
  const driverUuid = useWatch({ control, name: "driver_uuid" });
  const driverChanged = driverUuid !== readFor;

  useEffect(() => {
    if (driverChanged) uploads.discard();
  }, [driverChanged, uploads]);

  if (driverChanged) {
    return (
      <p className="w-full text-[13px]/5 text-label-secondary">
        The driver changed, so the photos read for the other driver were taken off. Go back to read
        the ticket for this driver, or finish the form by hand.
      </p>
    );
  }

  return (
    <div className="w-full">
      <DocumentReadResult
        check={read.driver_check}
        noun="ticket"
        warnings={read.warnings}
        summary={
          filled > 0
            ? `Filled ${filled} ${filled === 1 ? "field" : "fields"} from the ticket.`
            : "Nothing on the ticket could be read into the form."
        }
      >
        <SeriousnessCall read={read} />
      </DocumentReadResult>
    </div>
  );
}
