"use client";

import { useState } from "react";

import { sopHref, sopLanguageLabel, type SopDetail } from "@/entities/sop";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import {
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";

import { usePublishTranslationMutation } from "../hooks/use-publish-translation";

export interface PublishTranslationDialogProps {
  sop: SopDetail;
  language: string;
  /** The version the draft translates (`translates_version`). */
  translatesVersion: number | null;
  /** An AI draft: whoever publishes it reviews it. */
  aiDrafted: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Saves what the editor still holds; `false` stops the publish. */
  flush: () => Promise<boolean>;
}

/**
 * Publish a translation (`POST …/translations/{language}/publish`, backend
 * handoff 22) — the endpoint takes nothing, so this only confirms: the
 * pending autosave lands first, then the draft becomes the translation of
 * the version it started from. An AI draft is published as "AI draft,
 * reviewed by {you}". The backend's refusals ("The draft is still the
 * English text. Translate it first.") show here as sent. Mount it only while
 * open.
 */
export function PublishTranslationDialog({
  sop,
  language,
  translatesVersion,
  aiDrafted,
  open,
  onOpenChange,
  flush,
}: PublishTranslationDialogProps) {
  const router = useScopedRouter();
  const publish = usePublishTranslationMutation();
  const [flushing, setFlushing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const pending = flushing || publish.isPending;
  const name = sopLanguageLabel(language);

  const onPublish = async () => {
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
      { sopUuid: sop.uuid, language },
      {
        onSuccess: () => {
          showSuccessToast(`The ${name} translation of “${sop.title}” is published.`);
          onOpenChange(false);
          router.push(sopHref(sop.uuid, language));
        },
        onError: (error) => {
          const status = httpStatusOf(error);
          if (status === 409 || status === 422) {
            setFormError(getApiErrorMessage(error, "Couldn't publish the translation."));
            return;
          }
          showApiErrorToast(error, "Couldn't publish the translation.");
        },
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={`Publish the ${name} translation`}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          onCancel={() => onOpenChange(false)}
          onSubmit={() => void onPublish()}
          submitLabel="Publish"
          pendingLabel={flushing ? "Saving…" : "Publishing…"}
          isPending={pending}
        />
      }
    >
      <div className="flex flex-col gap-2 px-1 text-sm">
        <p className="text-label">
          {translatesVersion != null
            ? `It becomes the ${name} text of version ${translatesVersion}.`
            : `It becomes the ${name} text of the version it was started from.`}{" "}
          Readers who pick {name} see it from now on.
        </p>
        {aiDrafted ? (
          <p className="text-label-secondary">
            This is an AI draft: publishing it says you reviewed it (“AI draft, reviewed by” your
            name).
          </p>
        ) : null}
        {formError ? (
          <p role="alert" className="text-accent-red">
            {formError}
          </p>
        ) : null}
      </div>
    </FormModal>
  );
}
