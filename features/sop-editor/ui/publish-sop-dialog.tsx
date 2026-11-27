"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";

import { sopHref, type SopDetail } from "@/entities/sop";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import {
  EditDateField,
  EditTextareaField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/shared/ui/components/form";

import { usePublishSopMutation } from "../hooks/use-publish-sop";
import {
  isFirstSopVersion,
  localToday,
  publishSopFormDefaults,
  publishSopFormSchema,
  publishSopFormToBody,
  type PublishSopFormValues,
} from "../model/publish-schema";

const FORM_ID = "publish-sop-form";

export interface PublishSopDialogProps {
  sop: SopDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Saves what the editor still holds; `false` when the draft on the server
   * is not what is open (a refused save, a newer draft) — publishing stops.
   */
  flush: () => Promise<boolean>;
}

/**
 * Publish the draft as the next version (`POST …/publish`, backend handoff
 * 20 "Publishing"): when it takes effect (empty = now), what changed
 * (required from version 2) and whether it is a material change (version 1
 * always is). The pending autosave lands first. The backend's refusals — no
 * changes since the last version, a date before a scheduled version — show
 * in the dialog as sent. Mount it only while open.
 */
export function PublishSopDialog({ sop, open, onOpenChange, flush }: PublishSopDialogProps) {
  const router = useScopedRouter();
  const publish = usePublishSopMutation();
  const [flushing, setFlushing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const pending = flushing || publish.isPending;

  const isFirstVersion = isFirstSopVersion(sop);
  const today = useMemo(() => localToday(), []);
  const form = useForm<PublishSopFormValues>({
    resolver: zodResolver(publishSopFormSchema({ isFirstVersion, today })),
    defaultValues: publishSopFormDefaults(isFirstVersion),
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    setFlushing(true);
    const saved = await flush();
    setFlushing(false);
    if (!saved) {
      setFormError(
        "The latest changes couldn't be saved, so nothing was published. See the note above the text.",
      );
      return;
    }
    publish.mutate(
      {
        sopUuid: sop.uuid,
        body: publishSopFormToBody(values, {
          isFirstVersion,
          today,
          language: sop.source_language,
        }),
      },
      {
        onSuccess: (published) => {
          const version = published.upcoming_version ?? published.current_version;
          showSuccessToast(
            version ? `Version ${version.number} of “${published.title}” published.` : "Published.",
          );
          onOpenChange(false);
          router.push(sopHref(sop.uuid));
        },
        onError: (error) => {
          const status = httpStatusOf(error);
          if (status === 409 || status === 422) {
            const message = getApiErrorMessage(error, "Couldn't publish the SOP.");
            if (status === 422 && /change summary/i.test(message)) {
              form.setError("change_summary", { message });
            } else if (status === 422 && /take effect|can't start before/i.test(message)) {
              form.setError("effective_from", { message });
            } else {
              setFormError(message);
            }
            return;
          }
          showApiErrorToast(error, "Couldn't publish the SOP.");
        },
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={isFirstVersion ? "Publish version 1" : "Publish a new version"}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel="Publish"
          pendingLabel={flushing ? "Saving…" : "Publishing…"}
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-2"
        >
          <EditDateField
            control={form.control}
            name="effective_from"
            label="Takes effect"
            min={today}
            disabled={pending}
          />
          <p className="px-1 text-xs text-label-secondary">
            Leave it empty to publish now. A later date keeps the version in effect until then.
          </p>
          {isFirstVersion ? null : (
            <EditTextareaField
              control={form.control}
              name="change_summary"
              label="What changed"
              placeholder="What changed in this version"
              disabled={pending}
            />
          )}
          <FormField
            control={form.control}
            name="material_change"
            render={({ field }) => (
              <FormItem className="flex items-start gap-3 rounded-xl border border-line px-3 py-2.5">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    disabled={pending || isFirstVersion}
                    className="mt-0.5"
                  />
                </FormControl>
                <div className="flex flex-col gap-0.5">
                  <FormLabel className="text-sm font-medium text-label">Material change</FormLabel>
                  <p className="text-xs text-label-secondary">
                    {isFirstVersion
                      ? "The first version always counts: everyone it applies to acknowledges it."
                      : "Everyone it applies to must acknowledge it again."}
                  </p>
                </div>
              </FormItem>
            )}
          />
          {formError ? (
            <p role="alert" className="px-1 text-sm text-accent-red">
              {formError}
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
