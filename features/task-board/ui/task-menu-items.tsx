"use client";

import { useDepartmentOptionsQuery } from "@/entities/department";
import type { TaskRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/shared/ui/components/dropdown-menu";

import { useArchiveTaskMutation, usePromoteTaskMutation } from "../hooks";

/** Whether a card's "…" menu has anything for the caller (`task:update` or `task:delete`). */
export function useHasTaskMenu(): boolean {
  const canUpdate = useCan(PERMISSIONS.TASK_UPDATE);
  const canDelete = useCan(PERMISSIONS.TASK_DELETE);
  return canUpdate || canDelete;
}

export interface TaskMenuItemsProps {
  task: TaskRead;
  /** Delete was picked — the caller asks for confirmation (its dialog lives outside the menu). */
  onDelete: () => void;
}

/**
 * A card's "…" menu items — the dialog's footer menu and a List row's: "Send
 * to department" (every department but the card's own; unlike the rail's
 * Department it restarts the escalation clock) and Archive / Unarchive with
 * `task:update`, Delete with `task:delete`. Render them inside a
 * `DropdownMenuContent`; gate the menu itself on `useHasTaskMenu`.
 */
export function TaskMenuItems({ task, onDelete }: TaskMenuItemsProps) {
  const canUpdate = useCan(PERMISSIONS.TASK_UPDATE);
  const canDelete = useCan(PERMISSIONS.TASK_DELETE);
  const archiveTask = useArchiveTaskMutation();
  const promoteTask = usePromoteTaskMutation();
  const { options: departments } = useDepartmentOptionsQuery();

  const sendTargets = canUpdate
    ? departments.filter((department) => department.uuid !== task.department?.uuid)
    : [];

  return (
    <>
      {sendTargets.length > 0 ? (
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Send to department</DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="max-h-72 overflow-y-auto">
            {sendTargets.map((department) => (
              <DropdownMenuItem
                key={department.uuid}
                onSelect={() => promoteTask.mutate({ taskUuid: task.uuid, department })}
              >
                {department.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      ) : null}
      {canUpdate ? (
        <DropdownMenuItem
          onSelect={() => archiveTask.mutate({ taskUuid: task.uuid, archived: !task.is_archived })}
        >
          {task.is_archived ? "Unarchive" : "Archive"}
        </DropdownMenuItem>
      ) : null}
      {canDelete ? (
        <>
          {canUpdate ? <DropdownMenuSeparator /> : null}
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            Delete
          </DropdownMenuItem>
        </>
      ) : null}
    </>
  );
}
