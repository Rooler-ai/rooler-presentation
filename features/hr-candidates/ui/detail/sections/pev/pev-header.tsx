"use client";

import type { PevTabRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { cn } from "@/shared/lib/cn";
import { showApiErrorToast } from "@/shared/ui";
import { IconDownload01 } from "@/shared/ui/icons";

import { useDownloadPevInvestigationFile } from "../../../../hooks/use-candidate-pev-actions";
import { PevIconPill } from "./pev-icon-pill";

/** The deadline pill's colour by the backend's tone (amber | red | green). */
const DEADLINE_TONE: Record<string, string> = {
  amber: "text-accent-orange",
  red: "text-accent-red",
  green: "text-accent-green",
};

const PILL =
  "flex h-6 shrink-0 items-center rounded-md border border-line bg-surface px-2 text-xs/4.5 font-medium whitespace-nowrap";

/**
 * Who sent the first request and when — the explainer's second sentence
 * ("The assistant sent the requests on Oct 12, 2026, after Marcus signed their
 * offer, with the release they signed in the consent forms."). Nothing until
 * a request has gone out.
 */
const sentLine = (pev: PevTabRead, name: string) => {
  const tries = pev.requests.flatMap((request) => request.attempts ?? []);
  const sentAt = pev.requests
    .map((request) => request.sent_at)
    .filter((at): at is string => Boolean(at))
    .sort()[0];
  if (!sentAt) return null;
  const first = [...tries].filter((t) => t.at).sort((a, b) => (a.at! < b.at! ? -1 : 1))[0];
  // The automatic send has no user (`by` null) — the assistant's, like its follow-ups.
  const who = first?.by === "assistant" || first?.by == null ? "The assistant" : "You";
  const release = pev.release_signed ? ", with the release they signed in the consent forms" : "";
  return `${who} sent the requests on ${formatDate(sentAt)}, after ${name} signed their offer${release}.`;
};

/**
 * The PEV tab's head (Figma 5588:83273): "Previous employment verification"
 * (18/26 medium) over what the tab is and when the requests went out (14/20
 * tertiary, 625px); on the right the deadline (coloured by its tone), how
 * many DOT employers are done, and the investigation file's download (a
 * read: offered on an archived case too) — under the text when the column is
 * narrower than 1024px.
 */
export function PevHeader({
  candidateUuid,
  pev,
  firstName,
}: {
  candidateUuid: string;
  pev: PevTabRead;
  firstName: string | null | undefined;
}) {
  const name = firstName?.trim() || "the driver";
  const { summary } = pev;
  const sent = sentLine(pev, name);
  const download = useDownloadPevInvestigationFile(candidateUuid);

  const save = () => {
    if (download.isPending) return;
    download.mutate(`investigation-file-${name.toLowerCase().replace(/\s+/g, "-")}.pdf`, {
      onError: (error) => showApiErrorToast(error, "Could not download the investigation file"),
    });
  };

  return (
    // The pills sit beside the text once the column has room for both (Figma's
    // 1244px column); narrower, they drop under it rather than squeeze the text.
    <div className="flex flex-col items-start justify-between gap-2 @5xl:flex-row @5xl:gap-3">
      <div className="flex min-w-0 flex-col font-medium">
        <h2 className="text-lg/6.5 text-label">Previous employment verification</h2>
        <p className="max-w-156 text-sm/5 text-label-tertiary">
          Safety history from every DOT-regulated employer in the last 3 years.
          {sent ? ` ${sent}` : null}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        {summary.deadline_text ? (
          <span
            className={cn(
              PILL,
              DEADLINE_TONE[summary.deadline_tone ?? ""] ?? "text-label-secondary",
            )}
          >
            {summary.deadline_text}
          </span>
        ) : null}
        {summary.text ? (
          <span className={cn(PILL, "text-label-secondary")}>{summary.text}</span>
        ) : null}
        <PevIconPill
          icon={IconDownload01}
          label="Download the investigation file"
          onClick={save}
          pending={download.isPending}
        />
      </div>
    </div>
  );
}
