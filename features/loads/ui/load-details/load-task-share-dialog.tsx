"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { AssigneeSelect } from "@/entities/member";
import type { LoadTaskRead } from "@/shared/api/generated/models";
import { loadTaskPath } from "@/shared/lib";
import { loadTaskShareSchema, type LoadTaskShareValues } from "@/shared/schemas";
import { useScopedHref } from "@/shared/tenancy";
import { copyToClipboardWithToast, EditTextareaField, FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconCopy06, IconPlus, IconXClose } from "@/shared/ui/icons";

import { useShareLoadTaskMutation } from "../../hooks";

const SHARE_FORM_ID = "load-task-share-form";

/* The API's cap on one share. */
const MAX_RECIPIENTS = 20;

export interface LoadTaskShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loadUuid: string;
  task: LoadTaskRead;
}

/**
 * Shares a task (no design yet — the 440px form modal): its link to copy, or
 * an in-app notification to up to 20 colleagues with an optional note. The
 * link opens the load's Tasks tab with this task's dialog; sharing grants no
 * access of its own.
 *
 * People are added one by one through the assignee picker — it lists the
 * company's member directory, which every member may read (the user list
 * behind the generic user picker is owner/admin only).
 */
export function LoadTaskShareDialog({
  open,
  onOpenChange,
  loadUuid,
  task,
}: LoadTaskShareDialogProps) {
  const scopedHref = useScopedHref();
  const shareTask = useShareLoadTaskMutation();
  /* Names for the chips — the form holds only uuids. */
  const [names, setNames] = useState<Record<string, string>>({});
  const form = useForm<LoadTaskShareValues>({
    resolver: zodResolver(loadTaskShareSchema),
    defaultValues: { user_uuids: [], message: "" },
  });

  const setOpen = (next: boolean) => {
    if (!next) {
      form.reset();
      setNames({});
    }
    onOpenChange(next);
  };

  const copyLink = () => {
    // An absolute URL carrying the organization and the selection, so it opens
    // the same view for the recipient.
    const href = `${window.location.origin}${scopedHref(loadTaskPath(loadUuid, task.uuid))}`;
    void copyToClipboardWithToast(href, "Task link");
  };

  const onSubmit = form.handleSubmit(({ user_uuids, message }) => {
    shareTask.mutate(
      { taskUuid: task.uuid, body: { user_uuids, message: message || null } },
      { onSuccess: () => setOpen(false) },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={setOpen}
      title="Share task"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            disabled={shareTask.isPending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={SHARE_FORM_ID}
            className="h-9 rounded-[10px]"
            disabled={shareTask.isPending}
          >
            {shareTask.isPending ? <Spinner className="size-4" /> : "Send"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-secondary px-3 py-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-label">Link to this task</p>
            <p className="truncate text-xs text-label-tertiary">
              {task.reference ? `${task.reference} · ` : ""}
              {task.title}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-8 shrink-0 gap-1.5 rounded-[10px]"
            onClick={copyLink}
          >
            <IconCopy06 className="size-4" aria-hidden />
            Copy link
          </Button>
        </div>

        <Form {...form}>
          <form id={SHARE_FORM_ID} onSubmit={onSubmit} className="flex flex-col gap-1.5">
            <FormField
              control={form.control}
              name="user_uuids"
              render={({ field }) => {
                const add = (userUuid: string | null, label?: string) => {
                  if (!userUuid || field.value.includes(userUuid)) return;
                  if (field.value.length >= MAX_RECIPIENTS) return;
                  setNames((prev) => ({ ...prev, [userUuid]: label ?? "Unknown" }));
                  field.onChange([...field.value, userUuid]);
                };
                return (
                  <FormItem>
                    <div className="flex min-h-[50px] flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2">
                      {field.value.map((uuid) => (
                        <span
                          key={uuid}
                          className="flex h-7 items-center gap-1 rounded-lg border border-line bg-surface-secondary pr-1 pl-2 text-sm font-medium text-label"
                        >
                          {names[uuid] ?? "Unknown"}
                          <button
                            type="button"
                            aria-label={`Remove ${names[uuid] ?? "this person"}`}
                            onClick={() => field.onChange(field.value.filter((u) => u !== uuid))}
                            className="flex size-5 cursor-pointer items-center justify-center rounded text-label-tertiary hover:text-label"
                          >
                            <IconXClose className="size-3.5" aria-hidden />
                          </button>
                        </span>
                      ))}
                      {field.value.length < MAX_RECIPIENTS ? (
                        <AssigneeSelect
                          value={null}
                          onChange={add}
                          allowNone={false}
                          // Only people who can open the task's load.
                          companyUuid={task.company.uuid}
                        >
                          <button
                            type="button"
                            className="flex h-7 cursor-pointer items-center gap-1 rounded-lg px-1.5 text-sm font-medium text-label-secondary hover:bg-surface-tertiary data-[state=open]:bg-surface-tertiary"
                          >
                            <IconPlus className="size-4" aria-hidden />
                            {field.value.length ? "Add" : "Send to…"}
                          </button>
                        </AssigneeSelect>
                      ) : null}
                    </div>
                    <FormMessage />
                  </FormItem>
                );
              }}
            />
            <EditTextareaField control={form.control} name="message" label="Message (optional)" />
          </form>
        </Form>
      </div>
    </FormModal>
  );
}
