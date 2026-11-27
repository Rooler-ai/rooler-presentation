"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { TaskColumnRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  TASK_COLUMN_CATEGORIES,
  taskBoardColumnFormSchema,
  type TaskBoardColumnFormValues,
} from "@/shared/schemas";
import { ConfirmDialog, EditSelectField, EditTextField, FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Form } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconDotsHorizontal } from "@/shared/ui/icons";

import {
  useCreateColumnMutation,
  useDeleteColumnMutation,
  useReorderColumnsMutation,
  useUpdateColumnMutation,
} from "../hooks";
import { COLUMN_CATEGORY_LABEL, columnCategory } from "../model/column-agent";
import { ColumnAgentBadge, ColumnAgentDialog } from "./column-agent-dialog";

const CATEGORY_OPTIONS = TASK_COLUMN_CATEGORIES.map((value) => ({
  value,
  label: COLUMN_CATEGORY_LABEL[value],
}));

export interface ColumnMenuProps {
  column: TaskColumnRead;
  /** The board's columns, left to right — the menu moves this one among them. */
  columns: readonly TaskColumnRead[];
  onRename: () => void;
  onDelete: () => void;
}

/**
 * A column's "…" menu (`task_column:manage`): edit its name and category, set
 * its AI agent (also `task:update` + `ai:chat` — the agent acts with the
 * permissions of whoever configures it), move it one place left or right,
 * delete it. The last column cannot be deleted — the board needs one. The
 * column's agent mark sits before the button.
 */
export function ColumnMenu({ column, columns, onRename, onDelete }: ColumnMenuProps) {
  const reorderColumns = useReorderColumnsMutation();
  const canEditTasks = useCan(PERMISSIONS.TASK_UPDATE);
  const canChat = useCan(PERMISSIONS.AI_CHAT);
  const canConfigureAgent = canEditTasks && canChat;
  const [agentOpen, setAgentOpen] = useState(false);
  const index = columns.findIndex((c) => c.uuid === column.uuid);

  const moveBy = (step: -1 | 1) => {
    const order = columns.map((c) => c.uuid);
    const target = index + step;
    if (index === -1 || target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target]!, order[index]!];
    reorderColumns.mutate(order);
  };

  return (
    <>
      <ColumnAgentBadge column={column} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`${column.name}: column actions`}
            className="flex size-6 cursor-pointer items-center justify-center rounded-lg text-label-secondary hover:bg-surface-tertiary hover:text-label data-[state=open]:bg-surface-tertiary"
          >
            <IconDotsHorizontal className="size-4" aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={onRename}>Edit column…</DropdownMenuItem>
          {canConfigureAgent ? (
            <DropdownMenuItem onSelect={() => setAgentOpen(true)}>Agent…</DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={index <= 0} onSelect={() => moveBy(-1)}>
            Move left
          </DropdownMenuItem>
          <DropdownMenuItem disabled={index >= columns.length - 1} onSelect={() => moveBy(1)}>
            Move right
          </DropdownMenuItem>
          {columns.length > 1 ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                Delete
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {canConfigureAgent ? (
        <ColumnAgentDialog open={agentOpen} column={column} onClose={() => setAgentOpen(false)} />
      ) : null}
    </>
  );
}

const COLUMN_FORM_ID = "task-board-column-form";

export interface ColumnFormDialogProps {
  open: boolean;
  /** The column to rename; omitted → a new column at the right end. */
  column?: TaskColumnRead;
  onClose: () => void;
}

/**
 * Add a column, or edit one: its name (unique on the board — the API says so if
 * it is not) and its category. A Done column stamps the cards moved into it
 * completed; the API keeps `is_done` in step with the category.
 */
export function ColumnFormDialog({ open, column, onClose }: ColumnFormDialogProps) {
  const createColumn = useCreateColumnMutation();
  const updateColumn = useUpdateColumnMutation();
  const isPending = createColumn.isPending || updateColumn.isPending;
  const form = useForm<TaskBoardColumnFormValues>({
    resolver: zodResolver(taskBoardColumnFormSchema),
    defaultValues: { name: "", category: "todo" },
  });

  // Each opening starts from the column it was opened for.
  useEffect(() => {
    if (open) {
      form.reset({ name: column?.name ?? "", category: column ? columnCategory(column) : "todo" });
    }
  }, [open, column, form]);

  const onSubmit = form.handleSubmit((values) => {
    if (column) {
      updateColumn.mutate({ columnUuid: column.uuid, payload: values }, { onSuccess: onClose });
    } else {
      createColumn.mutate(values, { onSuccess: onClose });
    }
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={column ? "Edit column" : "Add column"}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 w-25 rounded-xl"
            disabled={isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={COLUMN_FORM_ID}
            className="h-9 w-25 rounded-xl"
            disabled={isPending}
          >
            {isPending ? <Spinner className="size-4" /> : column ? "Save" : "Add"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={COLUMN_FORM_ID} onSubmit={onSubmit} className="flex flex-col gap-1.5">
          <EditTextField control={form.control} name="name" label="Name" required />
          <EditSelectField
            control={form.control}
            name="category"
            label="Category"
            options={CATEGORY_OPTIONS}
            required
          />
          {/* One board per organization: a column is every company's, not the selected one's. */}
          <p className="px-1 text-xs/4 text-label-secondary">
            {column
              ? "Columns are shared across the organization — the new name shows for every company."
              : "Columns are shared across the organization — the new column appears on the board for every company."}
          </p>
        </form>
      </Form>
    </FormModal>
  );
}

export interface DeleteColumnDialogProps {
  /** The column to delete; `null` keeps the dialog closed. */
  column: TaskColumnRead | null;
  columns: readonly TaskColumnRead[];
  onClose: () => void;
}

/**
 * Confirms deleting a column and asks where its cards go. The target is always
 * asked for: the column may hold cards this view does not show (archived ones,
 * another company's), and the API will not delete a non-empty column without it.
 */
export function DeleteColumnDialog({ column, columns, onClose }: DeleteColumnDialogProps) {
  const deleteColumn = useDeleteColumnMutation();
  const others = columns.filter((c) => c.uuid !== column?.uuid);
  const [moveTo, setMoveTo] = useState<string | null>(null);
  // The picked target, unless it is the column being deleted now or is gone.
  const target = others.find((c) => c.uuid === moveTo)?.uuid ?? others[0]?.uuid ?? null;

  const confirm = () => {
    if (!column) return;
    deleteColumn.mutate({ columnUuid: column.uuid, moveTo: target }, { onSuccess: onClose });
  };

  return (
    <ConfirmDialog
      open={column !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`Delete "${column?.name ?? ""}"?`}
      description={
        <span className="flex flex-col gap-3">
          <span>The column is removed for everyone. Its cards are kept and moved to:</span>
          <Select value={target ?? ""} onValueChange={setMoveTo}>
            <SelectTrigger
              aria-label="Move its cards to"
              className="h-9 w-full rounded-[10px] border-line text-label shadow-none"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {others.map((c) => (
                <SelectItem key={c.uuid} value={c.uuid}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </span>
      }
      confirmLabel="Delete"
      pendingLabel="Deleting…"
      isPending={deleteColumn.isPending}
      onConfirm={confirm}
    />
  );
}
