"use client";

import { useRef, useState, type RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";

import type { BinderDetailRead, BinderQrRead } from "@/shared/api/generated/models";
import { logger, saveObjectUrl } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { copyToClipboardWithToast, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  IconAlertTriangle,
  IconDownload01,
  IconEye,
  IconInfoCircle,
  IconPrinter,
  IconRefreshCw,
  IconShare01,
} from "@/shared/ui/icons";

import { trucksKeys } from "../../../api/query-keys";
import { useRefreshBinderAfterPrint } from "../../../hooks";
import { downloadBinderCardPdf } from "../../../lib/binder-pdf";
import {
  binderCardDownloadedMessage,
  binderCardTruckNumber,
  binderQrCodeLine,
} from "../../../lib/binder-qr";
import {
  binderQrFilename,
  binderQrPng,
  binderQrShareText,
  isShareAbort,
} from "../../../lib/binder-qr-image";
import { OverviewCard } from "../overview/overview-card";
import { BinderQrCode } from "./binder-qr-code";
import { BinderQrReplaceDialog } from "./binder-qr-replace-dialog";
import { BinderScansBlock } from "./binder-scans-block";
import { useScopeKey } from "@/shared/tenancy";

/** The QR's side in the rail (~412px at xl): big enough to scan off the screen. */
const QR_SIZE = 168;

/**
 * A preview of the printed sticker card in our tokens. With a live code whose
 * `sticker_url` is known the preview draws its QR through `BinderQrCode`, the
 * same code the PDF prints; with no code yet, or one that can't be re-derived,
 * the spot is a dashed square that says why — never a QR that doesn't open this truck's binder.
 */
function BinderCardPreview({
  truckNumber,
  qr,
  qrRef,
}: {
  truckNumber: string;
  qr: BinderQrRead | null;
  qrRef: RefObject<SVGSVGElement | null>;
}) {
  return (
    <figure className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface-secondary px-4 py-5 text-center">
      <figcaption className="sr-only">Preview of the printed card</figcaption>
      <div className="flex flex-col items-center">
        <p className="text-xs/4 font-semibold tracking-widest text-label-tertiary uppercase">
          Truck
        </p>
        <p className="text-4xl/11 font-bold break-all text-label">{truckNumber || "—"}</p>
      </div>
      {qr?.sticker_url ? (
        <BinderQrCode ref={qrRef} value={qr.sticker_url} size={QR_SIZE} />
      ) : (
        <div
          style={{ width: QR_SIZE, height: QR_SIZE }}
          className="flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line bg-surface p-3"
        >
          <p className="text-sm/5 font-medium text-label-tertiary">
            {qr ? "This code can't be shown — replace it" : "No code yet"}
          </p>
          {qr ? (
            <p className="font-mono text-sm/5 font-semibold text-label-secondary">
              {qr.display_id}
            </p>
          ) : null}
        </div>
      )}
      <p className="text-sm/5 font-semibold text-label">Scan for this truck&apos;s documents</p>
    </figure>
  );
}

/**
 * The Binder tab's rail (§38, `docs/guides/fleet/03-binders.md`): the sticker
 * card (preview, its live code, Download card / Replace the code, the officer
 * view link) and the scan log under it. `qr` is null until the first print —
 * the first download creates the code, so the binder refreshes after it. A
 * code whose `sticker_url` can't be re-derived (the server key changed) can't
 * be printed again (409): the card says so and points at Replace.
 */
export function BinderQrSection({
  truckUuid,
  truckNumber,
  binder,
}: {
  truckUuid: string;
  truckNumber: string | null;
  binder: BinderDetailRead;
}) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const canUpdate = useCan(PERMISSIONS.TRUCK_UPDATE);
  const refreshAfterPrint = useRefreshBinderAfterPrint(truckUuid);
  const [downloading, setDownloading] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [imageAction, setImageAction] = useState<"download" | "share" | null>(null);
  const qrRef = useRef<SVGSVGElement | null>(null);

  const number = binderCardTruckNumber(truckNumber, binder);
  const qr = binder.qr ?? null;
  const cantReprint = qr !== null && !qr.sticker_url;

  const download = async () => {
    setDownloading(true);
    try {
      await downloadBinderCardPdf(truckUuid, number);
      showSuccessToast(binderCardDownloadedMessage(number));
    } catch (error) {
      logger.captureException(error, { source: "trucks/binder/download-card" });
      // 409: the code can't be printed again; 503: the server can't make cards.
      showApiErrorToast(error, "Couldn't download the card.");
    } finally {
      setDownloading(false);
      // The first print creates the code; a 409 may mean the code changed under us.
      void refreshAfterPrint();
    }
  };

  const qrImage = async () => {
    if (!qrRef.current) throw new Error("The QR code isn't on screen");
    return binderQrPng(qrRef.current, number);
  };

  /** The on-screen QR as a PNG, laid out like the printed card. */
  const downloadQr = async () => {
    setImageAction("download");
    try {
      const url = URL.createObjectURL(await qrImage());
      saveObjectUrl(url, binderQrFilename(number, truckUuid));
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      logger.captureException(error, { source: "trucks/binder/download-qr" });
      showApiErrorToast(error, "Couldn't save the QR code.");
    } finally {
      setImageAction(null);
    }
  };

  /**
   * The phone's share sheet with the QR image (WhatsApp, Telegram, email…);
   * where files can't be shared, the officer link; with no share sheet at all
   * (most desktops), the link is copied.
   */
  const shareQr = async () => {
    const link = qr?.sticker_url;
    if (!link) return;
    setImageAction("share");
    const { title, text } = binderQrShareText(number);
    try {
      const file = new File([await qrImage()], binderQrFilename(number, truckUuid), {
        type: "image/png",
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title, text, files: [file] });
      } else if (typeof navigator.share === "function") {
        await navigator.share({ title, text, url: link });
      } else {
        await copyToClipboardWithToast(link, "Officer link");
      }
    } catch (error) {
      if (!isShareAbort(error)) {
        logger.captureException(error, { source: "trucks/binder/share-qr" });
        showApiErrorToast(error, "Couldn't share the QR code.");
      }
    } finally {
      setImageAction(null);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <OverviewCard
        icon={IconPrinter}
        title="Sticker card"
        subtitle="Inside the cab door, for a roadside inspection"
      >
        <BinderCardPreview truckNumber={number} qr={qr} qrRef={qrRef} />

        {qr ? (
          <p className="text-sm/5 font-medium text-label-secondary">{binderQrCodeLine(qr)}</p>
        ) : (
          <p className="text-sm/5 font-medium text-label-secondary">
            No code yet — the first download creates it.
          </p>
        )}

        {cantReprint ? (
          <div
            role="alert"
            className="flex gap-2 rounded-xl border border-accent-orange p-3 text-sm/5 font-medium text-label"
          >
            <IconAlertTriangle className="size-5 shrink-0 text-accent-orange" aria-hidden="true" />
            <p>
              This code can&apos;t be printed again. Replace the code, then download the new card
              {canUpdate ? "" : " — ask someone who can edit trucks"}.
            </p>
          </div>
        ) : null}

        {canUpdate && qr?.sticker_url ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="h-9 flex-1 rounded-[10px]"
              disabled={imageAction !== null}
              onClick={() => void downloadQr()}
            >
              {imageAction === "download" ? (
                <Spinner className="size-4" aria-hidden />
              ) : (
                <IconDownload01 className="size-4" aria-hidden="true" />
              )}
              Download QR
            </Button>
            <Button
              variant="outline"
              className="h-9 flex-1 rounded-[10px]"
              disabled={imageAction !== null}
              onClick={() => void shareQr()}
            >
              {imageAction === "share" ? (
                <Spinner className="size-4" aria-hidden />
              ) : (
                <IconShare01 className="size-4" aria-hidden="true" />
              )}
              Share
            </Button>
          </div>
        ) : null}

        {canUpdate ? (
          <div className="flex flex-wrap gap-2">
            <Button
              className="h-9 flex-1 rounded-[10px]"
              disabled={downloading || cantReprint}
              onClick={() => void download()}
            >
              {downloading ? (
                <Spinner className="size-4" aria-hidden />
              ) : (
                <IconPrinter className="size-4" aria-hidden="true" />
              )}
              {downloading ? "Downloading…" : "Download card (PDF)"}
            </Button>
            {qr ? (
              <Button
                variant={cantReprint ? "destructive" : "outline"}
                className="h-9 flex-1 rounded-[10px]"
                disabled={downloading}
                onClick={() => setReplacing(true)}
              >
                <IconRefreshCw className="size-4" aria-hidden="true" />
                Replace the code
              </Button>
            ) : null}
          </div>
        ) : (
          <p className="text-sm/5 font-medium text-label-tertiary">
            Printing or replacing the card needs permission to edit trucks.
          </p>
        )}

        {qr?.sticker_url ? (
          <div className="flex flex-col gap-0.5">
            <a
              href={qr.sticker_url}
              target="_blank"
              rel="noopener noreferrer"
              // Opening the officer view logs a scan: refetch the log for when the user comes back.
              onClick={() =>
                void queryClient.invalidateQueries({
                  queryKey: trucksKeys.binderScans(scopeKey, truckUuid),
                })
              }
              className="flex w-fit items-center gap-1.5 text-sm/5 font-semibold text-accent-blue underline-offset-2 hover:underline"
            >
              <IconEye className="size-4" aria-hidden="true" />
              See what the officer sees
            </a>
            <p className="text-xs/4 font-medium text-label-tertiary">
              Opens in a new tab. It counts as a scan and shows up below.
            </p>
          </div>
        ) : null}

        <div className="flex gap-2 rounded-xl bg-surface-secondary p-3">
          <IconInfoCircle className="size-5 shrink-0 text-label-tertiary" aria-hidden="true" />
          <p className="text-sm/5 font-medium text-label-secondary">
            The code on the sticker never expires. Each scan opens a view that lasts 2 hours and
            shows only the documents switched on here.
          </p>
        </div>
      </OverviewCard>

      <BinderScansBlock truckUuid={truckUuid} />

      {canUpdate && qr ? (
        <BinderQrReplaceDialog
          truckUuid={truckUuid}
          truckNumber={number}
          open={replacing}
          onOpenChange={setReplacing}
        />
      ) : null}
    </div>
  );
}
