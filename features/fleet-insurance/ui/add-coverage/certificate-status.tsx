"use client";

import type { ReactNode } from "react";

import type { InsuranceDocumentDetail } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconAlertTriangle, IconRefreshCw } from "@/shared/ui/icons";

import { isReadingFresh } from "../../lib/documents";

/**
 * The certificate is still being read (202 → `reading`). The document query
 * polls every 5 s; past 30 minutes the backend's sweep marks it unreadable,
 * so the card then offers a refresh instead of a spinner.
 */
export function CertificateReading({
  doc,
  onRefresh,
  isRefreshing,
  onStartOver,
}: {
  doc: Pick<InsuranceDocumentDetail, "status" | "uploaded_at" | "file_name">;
  onRefresh: () => void;
  isRefreshing: boolean;
  onStartOver: () => void;
}) {
  const fresh = isReadingFresh(doc);
  return (
    <StatusCard
      tone={fresh ? "neutral" : "warn"}
      icon={
        fresh ? (
          <Spinner className="mt-0.5 size-4 shrink-0 text-label-secondary" />
        ) : (
          <IconAlertTriangle
            className="mt-0.5 size-4 shrink-0 text-accent-orange"
            aria-hidden="true"
          />
        )
      }
      title={fresh ? "Reading the certificate…" : "Still reading after 30 minutes"}
      text={
        fresh
          ? `${doc.file_name ? `${doc.file_name} — ` : ""}this can take a few minutes. The page updates by itself, and you can come back to it later.`
          : "It's checked again every minute until the read ends — or refresh now."
      }
      actions={
        <>
          {fresh ? null : (
            <Button
              type="button"
              variant="outline"
              className="h-8 rounded-[10px]"
              onClick={onRefresh}
              disabled={isRefreshing}
            >
              <IconRefreshCw className="size-4" aria-hidden="true" />
              Refresh
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            className="h-8 rounded-[10px]"
            onClick={onStartOver}
          >
            Upload a different file
          </Button>
        </>
      }
    />
  );
}

/** The read failed (`unreadable`): the backend's reason, then manual entry or another file. */
export function CertificateUnreadable({
  error,
  onEnterManually,
  onStartOver,
}: {
  error: string | null | undefined;
  onEnterManually: () => void;
  onStartOver: () => void;
}) {
  return (
    <StatusCard
      tone="bad"
      icon={
        <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-red" aria-hidden="true" />
      }
      title="The certificate couldn't be read"
      text={error ?? "Nothing could be read from this file."}
      actions={
        <>
          <Button type="button" className="h-8 rounded-[10px]" onClick={onEnterManually}>
            Enter it manually instead
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-[10px]"
            onClick={onStartOver}
          >
            Try another file
          </Button>
        </>
      }
    />
  );
}

export function StatusCard({
  tone,
  icon,
  title,
  text,
  actions,
}: {
  tone: "neutral" | "warn" | "bad";
  icon: ReactNode;
  title: string;
  text: ReactNode;
  actions?: ReactNode;
}) {
  const border =
    tone === "bad"
      ? "border-accent-red"
      : tone === "warn"
        ? "border-accent-orange"
        : "border-line bg-surface-secondary";
  return (
    <div
      className={cn(
        "flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border p-3",
        border,
      )}
      role="status"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        {icon}
        <div className="flex min-w-0 flex-col">
          <p className="text-sm/5 font-semibold text-label">{title}</p>
          <p className="text-sm/5 font-medium text-label-secondary">{text}</p>
        </div>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
