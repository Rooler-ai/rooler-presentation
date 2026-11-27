"use client";

import { useRef } from "react";

import {
  SafetyMainPanel,
  SafetyToneChip,
  companyHref,
  safetyPanelButtonClass,
} from "@/entities/safety";
import type { CrashDetail } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink, showApiErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconUpload01 } from "@/shared/ui/icons";

import {
  useAddCrashFileMutation,
  useCreateCrashDataqsDraftMutation,
} from "../../../hooks/use-crash-mutations";
import { useCrashDisputeQuery } from "../../../hooks/use-crash-queries";
import { useCrashPermissions } from "../../../hooks/use-crash-permissions";
import { preventabilityTone } from "../../../lib/crash-format";
import {
  preventabilityLine,
  preventabilityNoteShown,
  preventabilityRows,
} from "../../../lib/crash-main";

/** A police report is a PDF or a photo (handoff 03, `POST …/files`). */
const POLICE_REPORT_ACCEPT = "application/pdf,image/*";

/**
 * "Preventability" (Figma 6159:96865): the server's verdict as the chip, its
 * sentence (`preventability_line` — while there's no crash type, the police
 * report decides it) with Upload the crash report right under it while no
 * police report is on file, the Crash Indicator's line, what a "not
 * preventable" finding does to this crash (once), then the crash's
 * preventability review (Review — number and owner; Next — the server's next
 * step, or Closed and its day) and a Dispute row per other dispute (duplicate
 * crash, not reportable…). At the foot Open in Disputes — or Prepare the
 * request while an eligible crash has no review yet. Not drawn for an
 * incident (the page leaves it out).
 */
export function CrashPreventability({ crash }: { crash: CrashDetail }) {
  const router = useScopedRouter();
  const { canUpdate: canUpload } = useCrashPermissions();
  const canWriteDataqs = useCan(PERMISSIONS.DATAQS_WRITE);
  const { data: dispute } = useCrashDisputeQuery(crash.uuid);
  const upload = useAddCrashFileMutation();
  const draft = useCreateCrashDataqsDraftMutation();
  const fileInput = useRef<HTMLInputElement>(null);

  const onFile = (file: File | undefined) => {
    if (!file) return;
    upload.mutate(
      { crashUuid: crash.uuid, kind: "police_report", file },
      {
        onSuccess: () => showSuccessToast("Crash report attached."),
        onError: (error) => showApiErrorToast(error, "Couldn't upload the crash report."),
      },
    );
  };

  const onPrepare = () =>
    draft.mutate(crash.uuid, {
      onSuccess: (request) => {
        if (request.dispute_uuid)
          router.push(companyHref(`/safety/disputes/${request.dispute_uuid}`));
        else showSuccessToast("Request drafted");
      },
      onError: (error) => showApiErrorToast(error, "Couldn't prepare the request."),
    });

  const showUpload = canUpload && !crash.police_report_on_file;
  const review = crash.preventability_review ?? null;
  // The dispute card names the review's page; `undefined` while it loads.
  const reviewHref = review
    ? `/safety/disputes/${review.uuid}`
    : dispute && dispute.kind === "crash_preventability"
      ? `/safety/disputes/${dispute.uuid}`
      : null;
  const showPrepare =
    canWriteDataqs && !reviewHref && dispute !== undefined && crash.cpdp_status === "eligible";
  const busy = upload.isPending || draft.isPending;
  const rows = preventabilityRows(crash, dispute);
  const line = preventabilityLine(crash);
  const note = preventabilityNoteShown(crash);

  return (
    <SafetyMainPanel
      name="safety-crash-preventability"
      title="Preventability"
      chip={
        <SafetyToneChip
          label={crash.preventability ?? "Not reviewed"}
          tone={preventabilityTone(crash.preventability)}
        />
      }
      footer={
        reviewHref || showPrepare ? (
          <div className="flex flex-wrap gap-2">
            {reviewHref ? (
              <Button asChild variant="outline" className={safetyPanelButtonClass}>
                <ScopedLink href={companyHref(reviewHref)}>Open in Disputes</ScopedLink>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                className={safetyPanelButtonClass}
                disabled={busy}
                onClick={onPrepare}
              >
                {draft.isPending ? <Spinner className="size-4" /> : null}
                Prepare the request
              </Button>
            )}
          </div>
        ) : null
      }
    >
      <div className="flex flex-col gap-3 font-medium">
        {line || showUpload ? (
          <div className="flex flex-col items-start gap-2">
            {line ? <p className="text-sm/5 text-label">{line}</p> : null}
            {showUpload ? (
              <>
                <input
                  ref={fileInput}
                  type="file"
                  accept={POLICE_REPORT_ACCEPT}
                  className="hidden"
                  onChange={(event) => {
                    onFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <Button
                  type="button"
                  className="h-9 gap-1.5 rounded-xl px-3 shadow-none"
                  disabled={busy}
                  onClick={() => fileInput.current?.click()}
                >
                  {upload.isPending ? (
                    <Spinner className="size-4" />
                  ) : (
                    <IconUpload01 className="size-4" aria-hidden />
                  )}
                  Upload the crash report
                </Button>
              </>
            ) : null}
          </div>
        ) : null}
        {crash.crash_indicator?.line || note ? (
          <div className="flex flex-col gap-1 text-sm/5">
            {crash.crash_indicator?.line ? (
              <p className="text-label">{crash.crash_indicator.line}</p>
            ) : null}
            {note ? <p className="text-label-tertiary">{note}</p> : null}
          </div>
        ) : null}
        {rows.length > 0 ? (
          <dl className="flex flex-col gap-1.5 text-sm/5">
            {rows.map((row) => (
              <div key={row.key} className="flex min-w-0 gap-2">
                <dt className="w-[120px] shrink-0 text-label-secondary">{row.label}</dt>
                <dd className="min-w-0 text-label">{row.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </SafetyMainPanel>
  );
}
