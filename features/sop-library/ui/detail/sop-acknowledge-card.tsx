"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { sopKeys, type SopDetail } from "@/entities/sop";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatServerDateTime } from "@/shared/lib/format";
import { useScopeKey } from "@/shared/tenancy";
import { EditTextField, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconAlertTriangle, IconCheckCircle } from "@/shared/ui/icons";

import { useAcknowledgeSopMutation } from "../../hooks";
import {
  sopAckChangedNote,
  sopAckDisplay,
  sopAckErrorTarget,
  sopAckStatement,
  sopAckVersionUuid,
} from "../../lib";

const NAME_MESSAGE = "Type your full name to acknowledge.";

const acknowledgeFormSchema = z.object({
  typed_name: z.string().trim().min(2, NAME_MESSAGE).max(200, "Up to 200 characters."),
});
type AcknowledgeFormValues = z.infer<typeof acknowledgeFormSchema>;

/**
 * The reader's own acknowledgment, under the text on the Read tab
 * (`my_acknowledgment`): nothing when they are not asked; "Acknowledged on
 * {date}, version {n}" once done; while owed or overdue the sentence "I have
 * read and understood {SOP}, version {n}" — after "Changed: {what}. Please
 * read and acknowledge it again." when an amount it shows changed — a typed-name field and
 * "Acknowledge" (`POST …/acknowledge` with the version shown). A 409 — a newer
 * version took effect while they read — is said here and the SOP is read
 * again; a 422 sits under the name.
 */
export function SopAcknowledgeCard({ sop }: { sop: SopDetail }) {
  const display = sopAckDisplay(sop.my_acknowledgment);
  const versionUuid = sopAckVersionUuid(sop);
  const acknowledge = useAcknowledgeSopMutation();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const [stale, setStale] = useState<string | null>(null);

  const form = useForm<AcknowledgeFormValues>({
    resolver: zodResolver(acknowledgeFormSchema),
    defaultValues: { typed_name: "" },
  });

  if (display.kind === "none") return null;

  if (display.kind === "acknowledged") {
    return (
      <p
        role="status"
        className="flex items-start gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-label"
      >
        <IconCheckCircle className="mt-0.5 size-4 shrink-0 text-accent-green" aria-hidden />
        <span>
          You acknowledged
          {display.version != null ? ` version ${display.version}` : " it"}
          {display.acknowledgedAt ? ` on ${formatServerDateTime(display.acknowledgedAt)}` : ""}.
        </span>
      </p>
    );
  }

  if (!versionUuid) return null;

  const version = display.version ?? sop.current_version?.number ?? null;
  const overdue = display.kind === "overdue";
  const pending = acknowledge.isPending;

  const onSubmit = form.handleSubmit((values) => {
    setStale(null);
    acknowledge.mutate(
      {
        sopUuid: sop.uuid,
        body: {
          version_uuid: versionUuid,
          typed_name: values.typed_name.trim(),
          ...(sop.language ? { language: sop.language } : {}),
        },
      },
      {
        onSuccess: () => showSuccessToast("Acknowledged."),
        onError: (error) => {
          const target = sopAckErrorTarget(error);
          if (target.kind === "stale") {
            setStale(target.message);
            void queryClient.invalidateQueries({ queryKey: sopKeys.detail(scopeKey, sop.uuid) });
          } else if (target.kind === "name") {
            form.setError("typed_name", { type: "server", message: target.message });
          } else {
            showApiErrorToast(error, "Couldn't record your acknowledgment.");
          }
        },
      },
    );
  });

  return (
    <section
      aria-labelledby="sop-acknowledge-title"
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-surface p-4",
        overdue ? "border-accent-red/40" : "border-line",
      )}
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="sop-acknowledge-title" className="text-base font-medium text-label">
          {overdue ? "Your acknowledgment is overdue" : "Please acknowledge this SOP"}
        </h2>
        {display.dueOn ? (
          <p className={cn("text-sm", overdue ? "text-accent-red" : "text-label-secondary")}>
            {overdue ? "It was due" : "Due"} {formatDate(display.dueOn)}.
          </p>
        ) : null}
      </div>

      {display.changed ? (
        <p className="text-sm text-label">{sopAckChangedNote(display.changed)}</p>
      ) : null}

      <p className="text-sm text-label">{sopAckStatement(sop.title, version)}.</p>

      {stale ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label"
        >
          <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-red" aria-hidden />
          <span>{stale}</span>
        </p>
      ) : null}

      <Form {...form}>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-start"
        >
          <div className="min-w-0 flex-1">
            <EditTextField
              control={form.control}
              name="typed_name"
              label="Your full name"
              required
              disabled={pending}
            />
          </div>
          <Button type="submit" className="h-[50px] rounded-[10px] px-5" disabled={pending}>
            {pending ? <Spinner className="size-4" aria-hidden /> : null}
            Acknowledge
          </Button>
        </form>
      </Form>
    </section>
  );
}
