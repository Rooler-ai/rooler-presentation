import type { ReactNode } from "react";

import { IconCheckCircle } from "@/shared/ui/icons";

import type { DocumentRequestItem } from "../model/document-requests";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * One request's card: its label, the office's note, then the answer (`children`).
 * A received request keeps only the label and "Received" — nothing that was sent
 * (a typed SSN least of all) is shown back.
 */
export function DocumentRequestCardHead({
  request,
  children,
}: {
  request: DocumentRequestItem;
  children: ReactNode;
}) {
  const received = request.status === "received";

  return (
    <PublicCard className="flex flex-col gap-3" data-document-request={request.uuid}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-base leading-5.5 font-semibold text-label">{request.label}</h2>
          {request.note && !received ? (
            <p className="text-sm font-medium whitespace-pre-line text-label-tertiary">
              {request.note}
            </p>
          ) : null}
        </div>
        {received ? (
          <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-accent-green">
            <IconCheckCircle className="size-5" />
            Received
          </span>
        ) : null}
      </div>
      {received ? null : children}
    </PublicCard>
  );
}
