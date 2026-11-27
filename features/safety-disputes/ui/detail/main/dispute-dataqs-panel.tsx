"use client";

import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import {
  SAFETY_TONE_CLASSES,
  SafetyMainPanel,
  SafetyPanelEmpty,
  SafetyToneChip,
  safetyPanelButtonClass,
} from "@/entities/safety";
import type { DataQsRequestRead, DisputeDetail } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { cn } from "@/shared/lib/cn";
import {
  EditTextareaField,
  FormModal,
  FormModalFooter,
  copyToClipboardWithToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { IconCopy06, IconEdit02 } from "@/shared/ui/icons";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { usePatchDataqsRequestMutation } from "../../../hooks/use-dispute-mutations";
import {
  dataqsAttachedRows,
  dataqsBlockTitle,
  dataqsChip,
  dataqsHistoryLine,
} from "../../../lib/dispute-display";
import { requestTextSchema, type RequestTextValues } from "../../../model/new-dispute-schema";

/** The panel's inner boxes (Figma 6267:103756): 16px corners, 8px in. */
const BOX = "flex flex-col gap-2 rounded-2xl border border-line p-2";

/** The request's text: what was saved as filed, else the draft's narrative. */
const requestText = (request: DataQsRequestRead): string =>
  request.draft_text?.trim() || request.draft?.narrative?.trim() || "";

/** "Why it should change" (6267:103762): the grounds the records support, as bullets. */
function WhyItShouldChange({ request }: { request: DataQsRequestRead }) {
  const grounds = request.draft?.grounds_detected ?? [];
  if (grounds.length === 0) return null;
  return (
    <div className={BOX}>
      <p className="text-sm/[22px] font-semibold text-label">Why it should change</p>
      <ul className="flex list-disc flex-col gap-1 pl-[21px] text-sm/5 font-medium text-label">
        {grounds.map((ground, i) => (
          <li key={`${ground.grounds}-${i}`}>{ground.reason}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * "Attached to the request" (6267:103764): a dot row per file — green on the
 * dispute, grey still to attach — over the request text in its card box, then
 * Copy it · Edit.
 */
function AttachedToTheRequest({
  request,
  canEdit,
  onEdit,
}: {
  request: DataQsRequestRead;
  canEdit: boolean;
  onEdit: () => void;
}) {
  const rows = useMemo(() => dataqsAttachedRows(request), [request]);
  const text = requestText(request);
  if (rows.length === 0 && !text) return null;

  return (
    <div className={BOX}>
      <p className="text-sm/[22px] font-semibold text-label">Attached to the request</p>
      {rows.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.key} className="flex min-w-0 flex-col">
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    row.onFile ? SAFETY_TONE_CLASSES.success.dot : "bg-label-tertiary",
                  )}
                />
                <span className="min-w-0 text-xs/4 font-semibold break-words text-label">
                  {row.name}
                  <span className="sr-only">{row.onFile ? " (on file)" : " (not on file)"}</span>
                </span>
              </span>
              {row.sub ? (
                <span className="pl-4 text-xs/4 font-medium break-words text-label-secondary">
                  {row.sub}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {text ? (
        <>
          <p className="max-h-60 overflow-y-auto rounded-xl border border-line bg-surface-card p-2 text-xs/4 font-medium break-words whitespace-pre-wrap text-label">
            {text}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className={safetyPanelButtonClass}
              onClick={() => void copyToClipboardWithToast(text, "Request text")}
            >
              <IconCopy06 className="size-4" aria-hidden />
              Copy it
            </Button>
            {canEdit ? (
              <Button
                type="button"
                variant="outline"
                className={safetyPanelButtonClass}
                onClick={onEdit}
              >
                <IconEdit02 className="size-4" aria-hidden />
                Edit
              </Button>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Earlier requests of this dispute (the history beyond the current one); not in the frame. */
function EarlierRequests({ history }: { history: DataQsRequestRead[] }) {
  if (history.length < 2) return null;
  return (
    <div className={BOX}>
      <p className="text-sm/[22px] font-semibold text-label">Earlier requests</p>
      <ul className="flex flex-col gap-1 text-xs/4 font-medium">
        {history.map((request) => (
          <li key={request.uuid} className="flex flex-wrap justify-between gap-x-3">
            <span className="text-label">{dataqsHistoryLine(request)}</span>
            <span className="text-label-secondary">
              {[
                request.filed_at ? `filed ${formatDate(request.filed_at)}` : null,
                request.resolved_at ? `decided ${formatDate(request.resolved_at)}` : null,
              ]
                .filter(Boolean)
                .join(" · ") || formatDate(request.created_at)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Edit the request text (the answer to Q-D3): what goes into DataQs, saved as
 * `draft_text` ("as actually filed"). A press outside keeps it open.
 */
function EditRequestTextDialog({
  dispute,
  request,
  open,
  onOpenChange,
}: {
  dispute: DisputeDetail;
  request: DataQsRequestRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const patch = usePatchDataqsRequestMutation(dispute.uuid);
  const form = useForm<RequestTextValues>({
    resolver: zodResolver(requestTextSchema),
    defaultValues: { text: requestText(request) },
  });
  const pending = patch.isPending;

  useEffect(() => {
    if (open) form.reset({ text: requestText(request) });
    // Reset only when the dialog opens; the request is the one on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const save = form.handleSubmit((values) => {
    patch.mutate(
      { requestUuid: request.uuid, body: { draft_text: values.text.trim() } },
      {
        onSuccess: () => {
          showSuccessToast("Request text saved");
          onOpenChange(false);
        },
        onError: (e) => showApiErrorToast(e, "Couldn't save the request text."),
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Edit the request text"
      size="lg"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId="request-text-form"
          onCancel={() => onOpenChange(false)}
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form id="request-text-form" onSubmit={save} className="flex flex-col gap-2" noValidate>
          <p className="text-sm/5 font-medium text-label-secondary">
            What you file in DataQs. Rooler keeps this text as filed.
          </p>
          <EditTextareaField
            control={form.control}
            name="text"
            label="The request"
            className="h-[360px]"
            disabled={pending}
          />
        </form>
      </Form>
    </FormModal>
  );
}

/**
 * DataQs request (Figma 6258:102765): the 18px title and the request's chip
 * ("Missing 1 file" red), then Why it should change and Attached to the
 * request — the files, the request text, Copy it · Edit — and the earlier
 * requests. What moves the request is the next-step panel's. Without a
 * request yet, the server's line (a ticket waits on its court result).
 */
export function DisputeDataqsPanel({
  dispute,
  canWrite,
  grow = true,
}: {
  dispute: DisputeDetail;
  canWrite: boolean;
  /** Runs to the column's foot when stacked — the row's last panel (What it changes takes it when it is there). */
  grow?: boolean;
}) {
  const request = dispute.dataqs ?? null;
  const chip = dataqsChip(dispute);
  const [editing, setEditing] = useState(false);
  const canEdit = canWrite && dispute.status === "open";

  return (
    <SafetyMainPanel
      name="safety-dispute-dataqs"
      title={dataqsBlockTitle(dispute)}
      chip={<SafetyToneChip label={chip.label} tone={chip.tone} />}
      grow={grow}
    >
      {request ? (
        <div className="flex flex-col gap-2">
          <WhyItShouldChange request={request} />
          <AttachedToTheRequest
            request={request}
            canEdit={canEdit}
            onEdit={() => setEditing(true)}
          />
          <EarlierRequests history={dispute.dataqs_history ?? []} />
          {canEdit ? (
            <EditRequestTextDialog
              dispute={dispute}
              request={request}
              open={editing}
              onOpenChange={setEditing}
            />
          ) : null}
        </div>
      ) : (
        <SafetyPanelEmpty>{dispute.dataqs_status_text ?? "No request yet."}</SafetyPanelEmpty>
      )}
    </SafetyMainPanel>
  );
}
