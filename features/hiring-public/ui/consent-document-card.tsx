"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import { OutlineStatusBadge } from "@/shared/ui";
import { IconFile06 } from "@/shared/ui/icons";

import { hiringPublicApi } from "../api/requests";
import {
  useConsentAcceptanceMutation,
  useMarkConsentReadMutation,
} from "../hooks/use-consent-packet-mutations";
import { useReadToEnd } from "../hooks/use-read-to-end";
import {
  documentNote,
  hasPolicyPdf,
  isLocked,
  stateCopyLabel,
  stateCopyRequested,
  type PublicConsentDocument,
} from "../model/consent-packet";
import { ConsentCheckRow } from "./consent-check-row";
import { PublicCard } from "@/shared/ui/public-page";

/** Collapsed text height: with the 12px padding, the gap and the "show more" line the box is 200px (Figma). */
const COLLAPSED_TEXT_PX = 148;

/**
 * One numbered consent document (Figma 5675:82010): title + "Accepted" pill,
 * the collapsible text, its tick and — on FCRA — the free-copy box. Seeing the
 * end of the text records the read, which unlocks the tick on a gated document.
 */
export function ConsentDocumentCard({ token, doc }: { token: string; doc: PublicConsentDocument }) {
  const readMutation = useMarkConsentReadMutation(token);
  const acceptanceMutation = useConsentAcceptanceMutation(token);
  const { cardRef, endRef } = useReadToEnd(
    (timeOnDocumentMs) => readMutation.mutate({ docKey: doc.doc_key, timeOnDocumentMs }),
    doc.read,
  );
  const locked = isLocked(doc);
  const copyLabel = stateCopyLabel(doc);

  return (
    <PublicCard ref={cardRef} data-consent-document className="flex flex-col gap-2">
      <header className="flex items-start justify-between gap-2 md:items-center md:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-base font-semibold text-label md:bg-surface">
            {doc.number}
          </span>
          <h2 className="text-base leading-6 font-medium text-label md:leading-6.5 md:font-semibold">
            {doc.title}
          </h2>
        </div>
        {doc.accepted ? (
          <OutlineStatusBadge label="Accepted" className="rounded-xl px-2 text-accent-green" />
        ) : !doc.required ? (
          <OutlineStatusBadge label="Optional" className="rounded-xl px-2 text-label-tertiary" />
        ) : null}
      </header>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface-card">
        <ConsentDocumentText token={token} doc={doc} endRef={endRef} />
        <ConsentCheckRow
          checked={doc.accepted}
          disabled={locked}
          hint={locked ? "Read the document to the end to tick this box." : undefined}
          onCheckedChange={(accepted) =>
            acceptanceMutation.mutate({ docKey: doc.doc_key, accepted })
          }
          className="rounded-2xl"
        >
          {doc.ack_label}
        </ConsentCheckRow>
        {copyLabel ? (
          <ConsentCheckRow
            checked={stateCopyRequested(doc)}
            onCheckedChange={(requested) =>
              acceptanceMutation.mutate({
                docKey: doc.doc_key,
                accepted: doc.accepted,
                extra: { state_copy_requested: requested },
              })
            }
            className="border-t border-line"
          >
            {copyLabel}
          </ConsentCheckRow>
        ) : null}
      </div>
    </PublicCard>
  );
}

function ConsentDocumentText({
  token,
  doc,
  endRef,
}: {
  token: string;
  doc: PublicConsentDocument;
  endRef: RefObject<HTMLDivElement | null>;
}) {
  const textRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const note = documentNote(doc);

  useEffect(() => {
    const text = textRef.current;
    if (!text) return;
    const measure = () => setOverflows(text.scrollHeight > COLLAPSED_TEXT_PX + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(text);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3">
      {hasPolicyPdf(doc) ? (
        <a
          href={hiringPublicApi.consents.policyPdfUrl(token)}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center gap-2 self-start"
        >
          <IconFile06 className="size-5 shrink-0 text-primary" aria-hidden />
          <span className="flex flex-col">
            <span className="text-sm font-semibold text-primary group-hover:underline">
              Read the drug and alcohol policy
            </span>
            <span className="text-xs font-medium text-label-tertiary">
              PDF · opens in a new tab
            </span>
          </span>
        </a>
      ) : null}
      <div
        ref={textRef}
        className="flex flex-col gap-2 overflow-hidden text-sm font-medium text-label-secondary"
        style={expanded ? undefined : { maxHeight: COLLAPSED_TEXT_PX }}
      >
        {doc.paragraphs.map((paragraph, index) => (
          <p key={index} className="whitespace-pre-line">
            {paragraph}
          </p>
        ))}
        {note ? <p className="text-label-tertiary">{note}</p> : null}
        <div ref={endRef} aria-hidden className="h-px shrink-0" />
      </div>
      {overflows ? (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="self-end text-sm font-semibold text-primary hover:underline"
        >
          {expanded ? "show less" : "show more"}
        </button>
      ) : null}
    </div>
  );
}
