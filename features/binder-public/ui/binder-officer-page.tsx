"use client";

/**
 * # Binder officer view (`/binder/{code}`, spec §38)
 *
 * What a roadside officer sees after scanning the QR sticker in the truck's
 * cab — no login, the code is the credential. One screen, mobile-first:
 *
 * 1. status line — "Roadside documents · This view closes at 12:24 PM CDT";
 * 2. carrier — name, address, USDOT / MC, tap-to-call 24-hour safety line;
 * 3. truck — number, VIN, plate, year make model, the trailer hooked up now;
 * 4. documents — the switched-on, current ones by group; a tap fetches a
 *    5-minute signed URL and opens the real file in a new tab.
 *
 * Calls (`docs/guides/fleet/03-binders.md`, "Officer view"):
 * `GET /public/binders/{code}` opens a 2-hour view and returns its
 * `view_token` (logged; 10 scans per code per minute, so never refetched in
 * the background) → `GET /public/binders/views/{token}` → per document
 * `GET /public/binders/views/{token}/documents/{type}`.
 *
 * States, each one card: loading; unknown / replaced code (404 → ask the
 * driver for paper); view closed (410 — or 404 "isn't valid" — on the view,
 * 410 on a document → "Open the documents again" re-scans for a new view);
 * too many requests (429 → wait, retry); network → retry. A document that
 * fails otherwise shows a toast.
 */
import { useState } from "react";

import type { PublicDocument } from "@/shared/api/generated/models";
import { getApiErrorMessage, logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { PublicCard, PublicLinkError } from "@/shared/ui/public-page";

import { useBinderScanQuery, useBinderViewQuery, useOpenBinderDocumentMutation } from "../hooks";
import { binderErrorKind } from "../lib/officer-view";
import { BinderCarrierCard } from "./binder-carrier-card";
import { BinderDocumentsCard } from "./binder-documents-card";
import { BinderNoticeCard } from "./binder-notice-card";
import { BinderStatusCard } from "./binder-status-card";
import { BinderTruckCard } from "./binder-truck-card";

const PAPER_FALLBACK = "Ask the driver for the paper documents in the cab.";

export function BinderOfficerPage({ code }: { code: string }) {
  const scanQuery = useBinderScanQuery(code);
  const viewToken = scanQuery.data?.view_token;
  const viewQuery = useBinderViewQuery(viewToken);
  const openDocument = useOpenBinderDocumentMutation(viewToken);
  // The view token a document call found closed (410). A new scan brings a new
  // token, so the closed state clears itself.
  const [closedToken, setClosedToken] = useState<string | null>(null);

  const viewErrorKind = viewQuery.isError ? binderErrorKind(viewQuery.error) : null;
  const isViewClosed =
    (viewToken !== undefined && closedToken === viewToken) ||
    viewErrorKind === "closed" ||
    viewErrorKind === "not-found";

  // The documents whose signed URL is being fetched — one spinner per row,
  // since the officer may tap a second document before the first arrives.
  const [pendingTypes, setPendingTypes] = useState<ReadonlySet<string>>(() => new Set());

  const openDoc = (document: PublicDocument) => {
    const type = document.document_type;
    // Mobile browsers block `window.open` after an await: open the tab now,
    // inside the tap, and point it at the signed URL once it arrives.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    setPendingTypes((prev) => new Set(prev).add(type));
    // `mutateAsync` per tap, not `mutate` with callbacks: a second `mutate()`
    // drops the first call's callbacks, which would strand its blank tab.
    openDocument
      .mutateAsync(type)
      .then(({ url }) => {
        if (!tab) {
          // Popup blocked — open the file in this tab instead.
          window.location.assign(url);
          return;
        }
        // The officer closed the blank tab before the link arrived: leave this
        // page alone (navigating it away would re-scan on Back).
        if (!tab.closed) tab.location.href = url;
      })
      .catch((error: unknown) => {
        tab?.close();
        if (binderErrorKind(error) === "closed" && viewToken) {
          setClosedToken(viewToken);
          return;
        }
        logger.captureException(error, { source: "binder-public/open-document", type });
        showApiErrorToast(error, `Could not open the ${document.name}. Try again.`);
      })
      .finally(() => {
        setPendingTypes((prev) => {
          const next = new Set(prev);
          next.delete(type);
          return next;
        });
      });
  };

  // Every scan is logged and rate limited: a refetch already in flight is
  // joined, never cancelled and re-sent.
  const rescan = () => scanQuery.refetch({ cancelRefetch: false });

  if (scanQuery.isPending) return <LoadingCard />;

  if (scanQuery.isError) {
    const error = scanQuery.error;
    if (binderErrorKind(error) === "rate-limited") {
      return (
        <BinderNoticeCard
          title="Too many scans right now"
          description="Wait a minute and try again."
          action={
            <ActionButton isPending={scanQuery.isFetching} onClick={rescan}>
              Try again
            </ActionButton>
          }
        />
      );
    }
    return (
      <PublicLinkError
        error={error}
        onRetry={rescan}
        action={
          binderErrorKind(error) === "other" ? (
            <ActionButton isPending={scanQuery.isFetching} onClick={rescan}>
              Try again
            </ActionButton>
          ) : undefined
        }
        copy={{
          notFoundTitle: "This code isn't active",
          notFoundDescription: getApiErrorMessage(error, PAPER_FALLBACK),
          goneTitle: "This code isn't active",
          goneFallback: PAPER_FALLBACK,
        }}
      />
    );
  }

  if (isViewClosed) {
    return (
      <BinderNoticeCard
        title="This view has closed"
        description="The documents stay open for 2 hours after a scan. Open them again to start a new view."
        action={
          <ActionButton variant="default" isPending={scanQuery.isFetching} onClick={rescan}>
            Open the documents again
          </ActionButton>
        }
      />
    );
  }

  const scan = scanQuery.data;
  return (
    <>
      <BinderStatusCard expiresAt={scan.expires_at} />
      <BinderCarrierCard carrier={scan.carrier} />
      <BinderTruckCard truck={scan.truck} trailer={scan.trailer} />
      <BinderDocumentsCard
        documentsLine={scan.documents_line}
        view={viewQuery.data}
        isLoading={viewQuery.isPending}
        error={viewQuery.isError ? viewQuery.error : null}
        onRetry={() => viewQuery.refetch({ cancelRefetch: false })}
        isRetrying={viewQuery.isFetching}
        pendingTypes={pendingTypes}
        onOpen={openDoc}
      />
    </>
  );
}

function LoadingCard() {
  return (
    <PublicCard className="flex justify-center py-12">
      <Spinner className="size-6 text-label-tertiary" />
    </PublicCard>
  );
}

function ActionButton({
  children,
  isPending,
  onClick,
  variant = "outline",
}: {
  children: string;
  isPending: boolean;
  onClick: () => unknown;
  variant?: "default" | "outline";
}) {
  return (
    <Button
      type="button"
      variant={variant}
      onClick={onClick}
      disabled={isPending}
      aria-busy={isPending || undefined}
      className="h-11 rounded-xl px-4"
    >
      {isPending ? <Spinner className="size-4" aria-hidden="true" /> : null}
      {children}
    </Button>
  );
}
