"use client";

import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { DataQsRequestRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { dataqsDraftTextFormSchema, type DataqsDraftTextFormValues } from "@/shared/schemas";
import { EditTextareaField, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconEdit02 } from "@/shared/ui/icons";

import { usePatchDataQsRequestMutation } from "../../hooks/use-dataqs";
import { dataqsRequestText, isDataQsDraft } from "../../lib/dataqs";

/**
 * The request text — what is pasted into DataQs (`request-text.txt` in the
 * package). Editable as `draft_text` while the request is a draft; once filed
 * it reads as filed. Keyed by the request uuid by its host, which rebuilds the
 * package on the next download after `onTextSaved`.
 */
export function DataQsNarrative({
  request,
  canWrite,
  onTextSaved,
}: {
  request: DataQsRequestRead;
  canWrite: boolean;
  /** The text was saved — the stored package still has the old one. */
  onTextSaved?: () => void;
}) {
  const formId = useId();
  const patch = usePatchDataQsRequestMutation();
  const [editing, setEditing] = useState(false);
  const text = dataqsRequestText(request);
  const editable = canWrite && isDataQsDraft(request);
  // Filed meanwhile (another tab, the nightly import): the text reads as filed.
  const isEditing = editing && editable;
  const form = useForm<DataqsDraftTextFormValues>({
    resolver: zodResolver(dataqsDraftTextFormSchema),
    defaultValues: { draft_text: text },
  });

  const startEditing = () => {
    form.reset({ draft_text: text });
    setEditing(true);
  };

  const onSubmit = form.handleSubmit(({ draft_text }) => {
    patch.mutate(
      { requestUuid: request.uuid, body: { draft_text } },
      {
        onSuccess: () => {
          showSuccessToast("Request text saved. The next download rebuilds the package with it.");
          setEditing(false);
          onTextSaved?.();
        },
        onError: (error) => {
          logger.captureException(error, { source: "inspection/dataqs/draft-text" });
          showApiErrorToast(error, "Couldn't save the request text.");
        },
      },
    );
  });

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-label">Request text</h3>
        {editable && !isEditing ? (
          <Button variant="ghost" size="sm" onClick={startEditing}>
            <IconEdit02 className="size-4" aria-hidden />
            Edit
          </Button>
        ) : null}
      </div>

      {isEditing ? (
        <Form {...form}>
          <form
            id={formId}
            onSubmit={(event) => void onSubmit(event)}
            className="flex flex-col gap-2"
          >
            <EditTextareaField
              control={form.control}
              name="draft_text"
              label="Request text"
              disabled={patch.isPending}
              className="h-[280px] resize-y"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-xl border-line shadow-none"
                disabled={patch.isPending}
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-9 gap-1.5 rounded-xl px-4 shadow-none"
                disabled={patch.isPending}
              >
                {patch.isPending ? <Spinner className="size-4" /> : null}
                Save text
              </Button>
            </div>
          </form>
        </Form>
      ) : text ? (
        <p className="rounded-xl border border-line bg-surface-secondary px-3 py-2.5 text-sm whitespace-pre-line text-label">
          {text}
        </p>
      ) : (
        <p className="text-sm text-label-secondary">No request text yet.</p>
      )}
    </div>
  );
}
