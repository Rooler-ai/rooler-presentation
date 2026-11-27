"use client";

import { useState } from "react";
import { formatISO } from "date-fns";

import type { TaskReminderRead } from "@/shared/api/generated/models";
import { formatTaskDateTime } from "@/shared/lib/format";
import { DateTimeField } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconBell, IconXClose } from "@/shared/ui/icons";

import { useCancelLoadTaskReminderMutation, useSetLoadTaskReminderMutation } from "../../hooks";

/** The field's `YYYY-MM-DDTHH:MM` (local) as the API's ISO-8601 with the reader's offset. */
const toRemindAt = (local: string): string | null => {
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? null : formatISO(date);
};

/**
 * The caller's own reminder on a task (`PUT` / `DELETE /load-tasks/{uuid}/reminder`):
 * personal, invisible to colleagues, an in-app notification at `remind_at`.
 * Shown in the task dialog in both modes — it is not part of the task's edit.
 * A fired reminder (`notified_at` set) reads as such and can be set again.
 */
export function LoadTaskReminder({
  loadUuid,
  taskUuid,
  reminder,
}: {
  loadUuid: string;
  taskUuid: string;
  reminder: TaskReminderRead | null | undefined;
}) {
  const setReminder = useSetLoadTaskReminderMutation(loadUuid);
  const cancelReminder = useCancelLoadTaskReminderMutation(loadUuid);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const pending = setReminder.isPending || cancelReminder.isPending;

  const save = () => {
    const remindAt = toRemindAt(draft);
    if (!remindAt) return setError("Pick a date and time");
    if (new Date(remindAt).getTime() <= Date.now()) return setError("Must be in the future");
    setError(null);
    setReminder.mutate(
      { taskUuid, remindAt },
      {
        onSuccess: () => {
          setEditing(false);
          setDraft("");
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-1 px-4 py-3">
      <p className="text-sm font-medium text-label-tertiary">Reminder (only you)</p>
      {editing ? (
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <DateTimeField value={draft} onChange={setDraft} disabled={pending} />
            <Button
              type="button"
              size="sm"
              className="h-9 rounded-lg"
              onClick={save}
              disabled={pending}
            >
              {setReminder.isPending ? <Spinner className="size-4" /> : "Remind me"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-9 rounded-lg"
              disabled={pending}
              onClick={() => {
                setEditing(false);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
      ) : (
        <div className="flex min-h-9 flex-wrap items-center gap-2">
          {reminder ? (
            <span className="flex items-center gap-1.5 text-sm font-medium text-label">
              <IconBell className="size-4 shrink-0 text-label-secondary" aria-hidden />
              {formatTaskDateTime(reminder.remind_at)}
              {reminder.notified_at ? <span className="text-label-tertiary">· sent</span> : null}
            </span>
          ) : (
            <span className="text-sm font-medium text-label-tertiary">No reminder</span>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 rounded-lg"
            disabled={pending}
            onClick={() => setEditing(true)}
          >
            <IconBell className="size-4" aria-hidden />
            {reminder ? "Change" : "Remind me"}
          </Button>
          {reminder && !reminder.notified_at ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label="Cancel reminder"
              className="h-8 rounded-lg"
              disabled={pending}
              onClick={() => cancelReminder.mutate(taskUuid)}
            >
              {cancelReminder.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <IconXClose className="size-4" aria-hidden />
              )}
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}
