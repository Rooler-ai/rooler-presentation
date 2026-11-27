"use client";

import { useCallback, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { editIssueDetailFormSchema, type EditIssueDetailFormValues } from "@/shared/schemas";
import { showErrorToast, showSuccessToast } from "@/shared/ui";

import { useUpdateIssueMutation } from "../../../hooks/use-issue-mutations";
import {
  diffIssueEditValues,
  isEmptyIssuePatch,
  patchClearsIssuePin,
  toIssueEditFormValues,
} from "../../../lib/issue-edit-forms";
import type { IssueRead, IssueUpdate } from "../../../model/types";

/**
 * Edit-mode controller of the fleet issue detail page — the truck/driver canon:
 * the page is read-only until Edit is pressed, the draft lives in one form, and
 * Save PATCHes only what changed.
 *
 * One form for the whole page, not one per card: an issue is a single record
 * behind a single endpoint. Per-card forms exist on the driver page because its
 * cards are backed by five different records; copying that here would only
 * invent ways for the page to end up half-saved.
 *
 * Sub-tasks stay interactive in both modes. They are child records with their
 * own create/update/delete endpoints — nothing about a checkbox belongs in this
 * draft, and holding one hostage to Save would be a lie about what it saves.
 */
export function useIssueEditMode(issue: IssueRead | undefined) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmClearPinOpen, setConfirmClearPinOpen] = useState(false);
  const updateMutation = useUpdateIssueMutation();

  const form = useForm<EditIssueDetailFormValues>({
    resolver: zodResolver(editIssueDetailFormSchema) as Resolver<EditIssueDetailFormValues>,
    defaultValues: issue ? toIssueEditFormValues(issue) : undefined,
  });

  const startEditing = useCallback(() => {
    if (!issue) return;
    // Re-seed on every entry: the issue may have been refetched (or patched by
    // a realtime event) since the last time this form held anything.
    form.reset(toIssueEditFormValues(issue));
    setIsEditing(true);
  }, [form, issue]);

  const cancelEditing = useCallback(() => {
    if (issue) form.reset(toIssueEditFormValues(issue));
    setIsEditing(false);
  }, [form, issue]);

  const commit = useCallback(
    async (patch: IssueUpdate) => {
      if (!issue) return;
      try {
        await updateMutation.mutateAsync({ uuid: issue.uuid, data: patch });
        showSuccessToast("Task updated");
        setIsEditing(false);
      } catch (error) {
        showErrorToast(getApiErrorMessage(error, "Failed to save the task"));
      }
    },
    [issue, updateMutation],
  );

  const submitEdit = form.handleSubmit(async (values) => {
    if (!issue) return;
    const patch = diffIssueEditValues(issue, values);
    // Nothing moved — leaving edit mode IS the whole outcome; a PATCH with an
    // empty body would still bump `updated_at` and lie about who touched it.
    if (isEmptyIssuePatch(patch)) {
      setIsEditing(false);
      return;
    }
    // Clearing the pin throws away the one thing repair-shop search depends on,
    // and re-finding the spot means asking the driver again. Setting or moving
    // it needs no confirmation — only losing it does.
    if (patchClearsIssuePin(patch)) {
      setConfirmClearPinOpen(true);
      return;
    }
    await commit(patch);
  });

  const confirmClearPin = useCallback(() => {
    if (!issue) return;
    const patch = diffIssueEditValues(issue, form.getValues());
    void commit(patch).finally(() => setConfirmClearPinOpen(false));
  }, [commit, form, issue]);

  return {
    form,
    isEditing,
    isSaving: updateMutation.isPending,
    startEditing,
    cancelEditing,
    submitEdit,
    confirmClearPinOpen,
    setConfirmClearPinOpen,
    confirmClearPin,
  };
}

export type IssueEditMode = ReturnType<typeof useIssueEditMode>;
