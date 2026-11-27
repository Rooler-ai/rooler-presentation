"use client";

import { z } from "zod";

import type {
  UserMessageCreate,
  UserMessageRead,
  UserMessageUpdate,
} from "@/shared/api/generated/models";

export const userMessageFormSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(255, "Use at most 255 characters"),
  description: z.string().trim().max(1000, "Use at most 1000 characters"),
  content: z.string().trim().min(1, "Enter the message"),
});

export type UserMessageFormValues = z.infer<typeof userMessageFormSchema>;

/**
 * Seeds the form from an existing template, or from the system default when
 * the user is writing their first one for a type — starting from the default
 * beats starting from a blank box, and it is what they are replacing.
 */
export const userMessageToFormValues = (
  message: UserMessageRead | null,
  fallbackName: string,
): UserMessageFormValues => ({
  name: message?.name ?? fallbackName,
  description: message?.description ?? "",
  content: message?.content ?? "",
});

const trimToNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

/**
 * `message_type` is required on create and identifies the template's purpose —
 * it comes from the row being configured, never from user input, because the
 * backend enforces one template per user per type.
 */
export const userMessageFormValuesToCreate = (
  values: UserMessageFormValues,
  messageType: string,
): UserMessageCreate => ({
  name: values.name.trim(),
  content: values.content.trim(),
  message_type: messageType,
  description: trimToNull(values.description),
});

/** The type is fixed once created, so it is deliberately absent from the patch. */
export const userMessageFormValuesToUpdate = (
  values: UserMessageFormValues,
): UserMessageUpdate => ({
  name: values.name.trim(),
  content: values.content.trim(),
  description: trimToNull(values.description),
});
