"use client";

import type { ComponentType } from "react";

import { ESIGN_TONE_TEXT_CLASS } from "@/entities/esign";
import type { EsignBoardPackageRead, EsignDocumentRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { useScopeKey } from "@/shared/tenancy";
import { OutlineStatusBadge } from "@/shared/ui";
import {
  IconAlertTriangle,
  IconCheck,
  IconClock,
  IconInfoCircle,
  IconXClose,
} from "@/shared/ui/icons";

import {
  declinedDocumentLine,
  declineTitle,
  documentGlyph,
  documentSigners,
  ownerProfileHref,
  type DocumentGlyph,
} from "../lib/package-row";
import { PackageActionsBar } from "./package-actions-bar";

/** The 16px glyph in the white circle and its colour (Figma 6410:112709). */
const GLYPH: Record<DocumentGlyph, { icon: ComponentType<{ className?: string }>; tone: string }> =
  {
    your_turn: { icon: IconClock, tone: "text-accent-orange" },
    signed: { icon: IconCheck, tone: "text-primary" },
    scheduled: { icon: IconInfoCircle, tone: "text-label" },
    declined: { icon: IconXClose, tone: "text-accent-red" },
    stopped: { icon: IconInfoCircle, tone: "text-label-tertiary" },
    waiting: { icon: IconClock, tone: "text-label-secondary" },
  };

/** One line of the documents card: the glyph (none on a declined package), name, line, chips. */
function DocumentLine({
  doc,
  declinedAt,
  declinedPackage,
}: {
  doc: EsignDocumentRead;
  declinedAt?: string | null;
  /** Figma 6452:122465: no glyphs, the declined line in red, "Not signed" chips. */
  declinedPackage: boolean;
}) {
  const glyph = declinedPackage ? null : documentGlyph(doc);
  const declined = declinedPackage ? declinedDocumentLine(doc, declinedAt) : null;
  const { sub, chips } = declined ?? documentSigners(doc);
  const Glyph = glyph ? GLYPH[glyph] : null;

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line p-3 first:border-t-0">
      <div className="flex min-w-0 flex-[1_1_260px] items-center gap-3">
        {Glyph ? (
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface"
          >
            <Glyph.icon className={cn("size-4", Glyph.tone)} />
          </span>
        ) : null}
        <div className="flex min-w-0 flex-col">
          <span className="flex flex-wrap items-center gap-x-2">
            <span
              className={cn(
                "text-sm/5 font-medium",
                glyph === "stopped" ? "text-label-secondary" : "text-label",
              )}
            >
              {doc.name}
            </span>
            {doc.rule_code ? (
              <span className="text-xs/4 text-label-tertiary">{doc.rule_code}</span>
            ) : null}
          </span>
          <span
            className={cn(
              "text-xs/4 font-medium",
              declined?.declined
                ? "text-accent-red"
                : glyph === "your_turn"
                  ? "text-accent-orange"
                  : "text-label-secondary",
            )}
          >
            {sub}
          </span>
        </div>
      </div>
      <span className="flex flex-wrap gap-1.5">
        {chips.map((chip, index) => (
          <OutlineStatusBadge
            key={index}
            label={chip.label}
            className={cn("rounded-[10px] px-2", ESIGN_TONE_TEXT_CLASS[chip.tone])}
          />
        ))}
      </span>
    </li>
  );
}

/**
 * The decline card (Figma 6452:122322): a 2px soft-red frame on the grey
 * card, the x glyph, which document was declined and when, the driver's
 * reason in red as sent, then what a decline means.
 */
function DeclineCard({ row }: { row: EsignBoardPackageRead }) {
  return (
    <div
      role="alert"
      className="flex items-center gap-3 rounded-xl border-2 border-accent-red-disabled bg-surface-card p-3"
    >
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface"
      >
        <IconXClose className="size-4 text-accent-red" />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-col">
          <span className="text-sm/5 font-medium text-label">{declineTitle(row)}</span>
          {row.decline_reason ? (
            <span className="text-xs/4 font-medium text-accent-red">{row.decline_reason}</span>
          ) : null}
        </div>
        <span className="text-xs/4 font-medium text-label-secondary">
          Declining stops the whole package. Nothing in it was signed.
        </span>
      </div>
    </div>
  );
}

/** A notice over the documents: the driver's email changed since the package went out. */
function Notice({
  icon: Icon,
  title,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-accent-orange/30 bg-accent-orange/5 px-3 py-2.5 text-[13px]"
    >
      <Icon className="mt-0.5 size-4 flex-none text-accent-orange" />
      <span className="flex flex-col gap-0.5">
        <span className="font-medium text-label">{title}</span>
        {children}
      </span>
    </div>
  );
}

/**
 * The open row (Figma 6410:112705; declined 6452:122300): the old-email
 * notice and the decline card, then a grey card with one line per document —
 * glyph, name, its state in a line, the driver's and your chips — and the
 * actions under it (with "Open driver profile" among them).
 */
export function PackageDetails({ row }: { row: EsignBoardPackageRead }) {
  const scopeKey = useScopeKey();
  const profileHref = scopeKey ? ownerProfileHref(row) : null;
  const documents = row.documents ?? [];
  const declinedPackage = row.status === "declined";

  return (
    <div className="flex flex-col gap-2.5 px-3 pb-3">
      {row.old_email_flag ? (
        <Notice icon={IconAlertTriangle} title="Sent to an email the driver no longer uses">
          <span className="text-label-secondary">
            {row.current_email
              ? `The driver’s email is now ${row.current_email}.`
              : "The driver’s email has changed since this was sent."}
          </span>
        </Notice>
      ) : null}

      {declinedPackage ? <DeclineCard row={row} /> : null}

      {documents.length > 0 ? (
        <ul className="overflow-hidden rounded-xl border border-line bg-surface-card">
          {documents.map((doc) => (
            <DocumentLine
              key={doc.uuid}
              doc={doc}
              declinedAt={row.declined_at}
              declinedPackage={declinedPackage}
            />
          ))}
        </ul>
      ) : null}

      <PackageActionsBar row={row} profileHref={profileHref} />
    </div>
  );
}
