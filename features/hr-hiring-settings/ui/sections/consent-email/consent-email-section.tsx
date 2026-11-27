"use client";

import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import { cn } from "@/shared/lib/cn";
import {
  HIRING_CONSENT_EMAIL_MESSAGE_MAX,
  type HiringPipelineSettingsFormValues,
} from "@/shared/schemas";
import { EditTextareaField } from "@/shared/ui";
import { IconEye } from "@/shared/ui/icons";

import { useConsentEmailPreviewMutation } from "../../../hooks";
import { useHiringSettingsPage } from "../../page-context";
import { FormFieldset, SettingsSection } from "@/shared/ui/settings-page";
import { ConsentEmailPreviewDialog } from "./consent-email-preview-dialog";
import {
  consentMessageCounter,
  previewMessageFor,
  previewProblemMessages,
} from "./consent-message";

type Values = HiringPipelineSettingsFormValues;

/**
 * Consent email — the optional custom message sent with the consent link
 * (Figma 5772:95599, guide 11). Form: `consent_email_message` (≤ 300; "" = none).
 * The eye button previews the email with the unsaved message — it needs only
 * `hiring_settings:read`, so it stays enabled when the form is read-only.
 */
export function ConsentEmailSection() {
  const { control } = useFormContext<Values>();
  const { positionType } = useHiringSettingsPage();
  const message = useWatch({ control, name: "consent_email_message" }) ?? "";
  const preview = useConsentEmailPreviewMutation(positionType);
  const [open, setOpen] = useState(false);
  /** The text the last preview ran on — its `errors` show under the field until it changes. */
  const [previewedMessage, setPreviewedMessage] = useState<string | null>(null);

  const counter = consentMessageCounter(message.length, HIRING_CONSENT_EMAIL_MESSAGE_MAX);
  const inlineProblems =
    previewedMessage === message ? previewProblemMessages(preview.data?.errors) : [];

  const openPreview = () => {
    setPreviewedMessage(message);
    setOpen(true);
    preview.mutate({ message: previewMessageFor(message) });
  };

  return (
    <SettingsSection
      id="hiring-consent-email"
      title="Consent email"
      description="Sent with the consent link. Your company name, phone and address are always included, which also helps keep it out of spam."
    >
      <div className="flex flex-col gap-1.5 p-3">
        <div className="relative max-w-[682px]">
          <FormFieldset>
            <EditTextareaField
              control={control}
              name="consent_email_message"
              label="Custom message (optional)"
              placeholder="For example: Please finish these before your orientation on Monday."
              className="h-[100px] pr-10"
            />
          </FormFieldset>
          {/* Outside the fieldset: the preview needs only hiring_settings:read. */}
          <button
            type="button"
            onClick={openPreview}
            aria-label="Preview the email"
            title="Preview the email"
            className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-lg text-label-secondary transition-colors hover:bg-surface-secondary hover:text-label disabled:cursor-not-allowed disabled:opacity-50"
          >
            <IconEye className="size-5" aria-hidden />
          </button>
        </div>
        <div className="flex max-w-[682px] items-start justify-between gap-4">
          {inlineProblems.length ? (
            <ul
              role="alert"
              className="flex flex-col gap-0.5 text-xs leading-[18px] text-accent-red"
            >
              {inlineProblems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          ) : (
            <span />
          )}
          <span
            className={cn(
              "shrink-0 text-xs leading-[18px] tabular-nums",
              counter.over ? "text-accent-red" : "text-label-tertiary",
            )}
            aria-live="polite"
          >
            {counter.label}
          </span>
        </div>
      </div>
      <ConsentEmailPreviewDialog
        open={open}
        onOpenChange={setOpen}
        isPending={preview.isPending}
        isError={preview.isError}
        preview={preview.data}
      />
    </SettingsSection>
  );
}
