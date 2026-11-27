"use client";

import type { ReactNode } from "react";

import type { ConfirmedCoverage } from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import { IconCheckCircle } from "@/shared/ui/icons";

import { certificateSaveSummary } from "../../lib/certificate";
import { ScopedLink } from "@/shared/ui";

/**
 * What a certificate's save created and updated — the backend's answer
 * (`confirmed_coverages`), right after "Save coverages" and on an
 * already-confirmed certificate opened later — then the way back.
 */
export function CertificateResult({
  coverages,
  title,
  note,
  backHref,
  onUploadAnother,
  extraActions,
}: {
  coverages: readonly ConfirmedCoverage[] | null | undefined;
  /** Defaults to "N coverages saved". */
  title?: string;
  /** A line under the title, e.g. when it was saved. */
  note?: string;
  /** "Back to policies"; left out when absent. */
  backHref?: string;
  onUploadAnother?: () => void;
  extraActions?: ReactNode;
}) {
  const summary = certificateSaveSummary(coverages);
  const total = summary.created.length + summary.updated.length;
  return (
    <div className="flex w-full flex-col gap-3" role="status">
      <div className="flex flex-col">
        <div className="flex items-center gap-2">
          <IconCheckCircle className="size-5 text-accent-green" aria-hidden="true" />
          <h2 className="text-lg/7 font-semibold text-label">
            {title ?? `${total} coverage${total === 1 ? "" : "s"} saved`}
          </h2>
        </div>
        {note ? <p className="text-sm/5 font-medium text-label-tertiary">{note}</p> : null}
      </div>
      <SummaryList title="Created" items={summary.created} />
      <SummaryList title="Updated" items={summary.updated} />
      {extraActions || onUploadAnother || backHref ? (
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          {extraActions}
          {onUploadAnother ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-xl"
              onClick={onUploadAnother}
            >
              Upload another certificate
            </Button>
          ) : null}
          {backHref ? (
            <Button asChild className="h-9 rounded-xl">
              <ScopedLink href={backHref}>Back to policies</ScopedLink>
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SummaryList({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-3">
      <p className="text-sm/5 font-semibold text-label">{title}</p>
      <ul className="flex flex-col gap-0.5">
        {items.map((item, index) => (
          <li key={`${item}-${index}`} className="text-sm/5 font-medium text-label-secondary">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
