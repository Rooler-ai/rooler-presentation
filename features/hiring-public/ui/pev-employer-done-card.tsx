"use client";

import { formatDateTime } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconCheckCircle, IconDownload01, IconLock01 } from "@/shared/ui/icons";

import type { PevPdfKind } from "../hooks/use-pev-employer";
import type { PevEmployerSubmitted } from "../model/pev-employer";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * After the submit. With the page session: what was sent and "Download a copy"
 * (and the driver's release when it was offered). Without one — a later visit —
 * only that the request is answered: the code check refuses an answered link.
 */
export function PevEmployerDoneCard({
  submitted,
  withSession,
  releaseAvailable,
  downloading,
  onDownload,
}: {
  submitted: PevEmployerSubmitted | null | undefined;
  withSession: boolean;
  releaseAvailable: boolean;
  downloading: PevPdfKind | null;
  onDownload: (kind: PevPdfKind) => void;
}) {
  const lines = submitted?.summary_lines ?? [];
  const when = submitted?.submitted_at ? formatDateTime(submitted.submitted_at) : null;

  return (
    <PublicCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface-card text-accent-green">
        <IconCheckCircle className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">
          {withSession ? "Thank you — your answer was sent" : "This request is already answered"}
        </h1>
        <p className="text-sm font-medium text-label-tertiary">
          {submitted?.already_answered
            ? "An answer was already recorded for this request, so yours was kept as an extra file."
            : when
              ? `Submitted ${when}${submitted?.responder_name ? ` by ${submitted.responder_name}` : ""}.`
              : null}{" "}
          {withSession ? "" : "Thank you."}
        </p>
      </div>
      {withSession && lines.length > 0 ? (
        <ul className="flex w-full max-w-md flex-col gap-1 rounded-2xl border border-line bg-surface-card p-3 text-left text-sm font-medium text-label-secondary">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      {withSession && (submitted?.copy_available || releaseAvailable) ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          {submitted?.copy_available ? (
            <Button
              type="button"
              variant="outline"
              disabled={downloading !== null}
              onClick={() => onDownload("copy")}
              className="h-11 rounded-xl px-3 md:h-9"
            >
              {downloading === "copy" ? (
                <Spinner className="size-4" />
              ) : (
                <IconDownload01 className="size-5" />
              )}
              Download a copy
            </Button>
          ) : null}
          {releaseAvailable ? (
            <Button
              type="button"
              variant="outline"
              disabled={downloading !== null}
              onClick={() => onDownload("release")}
              className="h-11 rounded-xl px-3 md:h-9"
            >
              {downloading === "release" ? (
                <Spinner className="size-4" />
              ) : (
                <IconDownload01 className="size-5" />
              )}
              Driver&apos;s signed release
            </Button>
          ) : null}
        </div>
      ) : null}
    </PublicCard>
  );
}

/** Five wrong codes: the link is locked until the company sends a new one. */
export function PevEmployerLockedCard({ companyName }: { companyName: string | null | undefined }) {
  return (
    <PublicCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface-card text-accent-orange">
        <IconLock01 className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">This link is locked</h1>
        <p className="text-sm font-medium text-label-tertiary">
          It was locked after too many wrong codes. Ask {companyName || "the company that sent it"}{" "}
          for a new link.
        </p>
      </div>
    </PublicCard>
  );
}
