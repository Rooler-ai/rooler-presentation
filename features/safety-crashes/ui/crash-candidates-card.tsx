"use client";

import { useRef } from "react";

import { SafetyPill, companyHref } from "@/entities/safety";
import type { AppSafetyDisputesSchemasDisputesCandidateRead as CrashCandidate } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconUpload01 } from "@/shared/ui/icons";

import {
  useAddCrashFileMutation,
  useCreateCrashDataqsDraftMutation,
  useDismissCrashCandidateMutation,
} from "../hooks/use-crash-mutations";
import { useCrashPermissions } from "../hooks/use-crash-permissions";
import { useCrashCandidatesQuery } from "../hooks/use-crash-queries";
import { candidatePillText } from "../lib/crash-format";

/** The board's 36px buttons (the page header's). */
const BUTTON = "h-9 gap-1.5 rounded-[10px] px-3 shadow-none";

/** A police report is a PDF or a photo (handoff 03, `POST …/files`). */
const POLICE_REPORT_ACCEPT = "application/pdf,image/*";

function CandidateItem({ candidate }: { candidate: CrashCandidate }) {
  const router = useScopedRouter();
  const canWriteDataqs = useCan(PERMISSIONS.DATAQS_WRITE);
  const { canUpdate: canUpload } = useCrashPermissions();
  const fileInput = useRef<HTMLInputElement>(null);

  const upload = useAddCrashFileMutation();
  const draft = useCreateCrashDataqsDraftMutation();
  const dismiss = useDismissCrashCandidateMutation();
  const crashUuid = candidate.crash_uuid;
  const pill = candidatePillText(candidate.details);
  const busy = upload.isPending || draft.isPending || dismiss.isPending;

  const onFile = (file: File | undefined) => {
    if (!file || !crashUuid) return;
    upload.mutate(
      { crashUuid, kind: "police_report", file },
      {
        onSuccess: () => showSuccessToast("Crash report attached. The request is ready to file."),
        onError: (error) => showApiErrorToast(error, "Couldn't upload the crash report."),
      },
    );
  };

  const onPrepare = () => {
    if (!crashUuid) return;
    draft.mutate(crashUuid, {
      onSuccess: (request) => {
        if (request.dispute_uuid) {
          router.push(companyHref(`/safety/disputes/${request.dispute_uuid}`));
        } else {
          showSuccessToast("Request drafted");
        }
      },
      onError: (error) => showApiErrorToast(error, "Couldn't prepare the request."),
    });
  };

  const onDismiss = () => {
    dismiss.mutate(
      {
        candidateUuid: candidate.uuid,
        reason: candidate.reason_code === "low_value" ? "low_value" : null,
      },
      {
        onSuccess: () => showSuccessToast("Noted: not filing for this crash"),
        onError: (error) => showApiErrorToast(error, "Couldn't dismiss the suggestion."),
      },
    );
  };

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm/5 font-semibold text-label">{candidate.title}</h3>
        {pill ? (
          <SafetyPill tone={candidate.reason_code === "low_value" ? "neutral" : "warning"}>
            {pill}
          </SafetyPill>
        ) : null}
      </div>
      <p className="text-sm/5 text-label-secondary">{candidate.text}</p>

      {crashUuid && (canUpload || canWriteDataqs) ? (
        <div className="flex flex-wrap items-center gap-2">
          {canUpload ? (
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
                variant="outline"
                className={cn(BUTTON, "border-line bg-surface")}
                disabled={busy}
                onClick={() => fileInput.current?.click()}
              >
                {upload.isPending ? (
                  <Spinner className="size-4" />
                ) : (
                  <IconUpload01 className="size-4" aria-hidden />
                )}
                Upload the report
              </Button>
            </>
          ) : null}
          {canWriteDataqs ? (
            <>
              <Button type="button" className={BUTTON} disabled={busy} onClick={onPrepare}>
                {draft.isPending ? <Spinner className="size-4" /> : null}
                Prepare the request
              </Button>
              <Button
                type="button"
                variant="ghost"
                className={cn(BUTTON, "text-label-secondary")}
                disabled={busy}
                onClick={onDismiss}
              >
                Don’t file
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/**
 * "Crashes that look not preventable" — the nightly dispute candidates for
 * crashes (needs `dataqs:read`): a white panel over the table, as the board's
 * other panels, only while some remain. A card per crash (the summary cards'
 * look), side by side when they fit (one fills the row); past two rows the panel scrolls inside so
 * the table keeps its room. Title, text and the pill's facts are the server's.
 */
export function CrashCandidatesCard() {
  const { data: candidates } = useCrashCandidatesQuery();
  if (!candidates || candidates.length === 0) return null;

  return (
    <section
      aria-labelledby="crash-candidates-title"
      className="flex shrink-0 flex-col gap-2 bg-surface p-3"
    >
      <h2 id="crash-candidates-title" className="text-lg/6 font-semibold text-label">
        Crashes that look not preventable
      </h2>
      <ul className="grid max-h-[290px] grid-cols-[repeat(auto-fit,minmax(min(100%,460px),1fr))] gap-2 overflow-y-auto">
        {candidates.map((candidate) => (
          <CandidateItem key={candidate.uuid} candidate={candidate} />
        ))}
      </ul>
    </section>
  );
}
