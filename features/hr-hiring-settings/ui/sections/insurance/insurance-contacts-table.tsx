"use client";

import { toast } from "sonner";

import { cn } from "@/shared/lib/cn";
import { GridTable, gridTableHeadCellClass, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { IconDotsVertical, IconEdit02, IconTrash01 } from "@/shared/ui/icons";

import {
  useDeleteInsuranceContactMutation,
  useRestoreInsuranceContactMutation,
} from "../../../hooks/use-insurance-contacts";
import type { InsuranceContact } from "../../../model/types";
import { coverageLabelsOf, describeNotices } from "./insurance-contacts-lib";

const bodyCell = "px-4 py-3 align-middle text-sm/5 font-medium text-label whitespace-normal";

/** Two lines in a cell: a 14/18 semibold title over a secondary line. */
function TwoLineCell({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="truncate text-sm/[18px] font-semibold text-label">{title}</span>
      <span className="truncate text-sm/5 font-medium text-label-secondary">{sub}</span>
    </div>
  );
}

function ContactRowMenu({
  contact,
  canUpdate,
  canDelete,
  isRemoving,
  onEdit,
  onRemove,
}: {
  contact: InsuranceContact;
  canUpdate: boolean;
  canDelete: boolean;
  isRemoving: boolean;
  onEdit: (contact: InsuranceContact) => void;
  onRemove: (contact: InsuranceContact) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          aria-label={`Actions for ${contact.name}`}
          disabled={isRemoving}
          className="size-[30px] shrink-0 cursor-pointer rounded-full border border-line bg-surface-secondary p-0 text-label hover:text-primary [&_svg]:size-4"
        >
          <IconDotsVertical aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        {canUpdate ? (
          <DropdownMenuItem onSelect={() => onEdit(contact)}>
            <IconEdit02 className="size-4" aria-hidden />
            Edit
          </DropdownMenuItem>
        ) : null}
        {canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onRemove(contact)}>
            <IconTrash01 className="size-4" aria-hidden />
            Remove
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The insurer contacts (Figma 5764:93087): No, Agent (name + email), Insurance
 * company (+ policy number), Coverage pills, Gets notices for, Actions ⋮.
 */
export function InsuranceContactsTable({
  contacts,
  isLoading,
  canUpdate,
  canDelete,
  onEdit,
}: {
  contacts: readonly InsuranceContact[];
  isLoading: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (contact: InsuranceContact) => void;
}) {
  const showActions = canUpdate || canDelete;
  // Here, not per row: a removed contact's row unmounts on the refetch, and a
  // mutation whose component is gone never runs its `mutate(…, { onSuccess })` —
  // the Undo's "Restored …" toast would be lost.
  const remove = useDeleteInsuranceContactMutation();
  const restore = useRestoreInsuranceContactMutation();
  const onRemove = (contact: InsuranceContact) =>
    remove.mutate(contact.uuid, {
      // Soft delete — the toast's Undo restores the contact.
      onSuccess: () =>
        toast.success(`Removed ${contact.name}.`, {
          action: {
            label: "Undo",
            onClick: () =>
              restore.mutate(contact.uuid, {
                onSuccess: () => showSuccessToast(`Restored ${contact.name}.`),
              }),
          },
        }),
    });
  const columnCount = showActions ? 6 : 5;
  const headCell = gridTableHeadCellClass;

  return (
    <GridTable minWidth="min-w-[880px]">
      <TableHeader className="bg-surface-secondary">
        <TableRow className="border-line hover:bg-transparent">
          <TableHead className={cn(headCell, "w-12 text-center")}>No</TableHead>
          <TableHead className={cn(headCell, "w-[280px]")}>Agent</TableHead>
          <TableHead className={cn(headCell, "w-[280px]")}>Insurance company</TableHead>
          <TableHead className={headCell}>Coverage</TableHead>
          <TableHead className={headCell}>Gets notices for</TableHead>
          {showActions ? <TableHead className={cn(headCell, "w-[90px]")}>Actions</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {isLoading ? (
          <TableRow className="border-line hover:bg-transparent">
            <TableCell colSpan={columnCount} className="px-4 py-3">
              <Skeleton className="h-9 w-full" />
            </TableCell>
          </TableRow>
        ) : contacts.length === 0 ? (
          <TableRow className="border-line hover:bg-transparent">
            <TableCell
              colSpan={columnCount}
              className="h-14 px-4 text-center text-sm/5 font-medium text-label-secondary"
            >
              No contacts yet. Add the agent who should hear about new hires.
            </TableCell>
          </TableRow>
        ) : (
          contacts.map((contact, index) => (
            <TableRow key={contact.uuid} className="border-line hover:bg-transparent">
              <TableCell className={cn(bodyCell, "text-center tabular-nums")}>
                {index + 1}
              </TableCell>
              <TableCell className={bodyCell}>
                <TwoLineCell title={contact.name} sub={contact.email} />
              </TableCell>
              <TableCell className={bodyCell}>
                <TwoLineCell
                  title={contact.company_name}
                  sub={
                    contact.policy_number ? `Policy ${contact.policy_number}` : "No policy number"
                  }
                />
              </TableCell>
              <TableCell className={bodyCell}>
                <div className="flex flex-wrap gap-1">
                  {coverageLabelsOf(contact).map((label) => (
                    <span
                      key={label}
                      className="inline-flex h-6 items-center rounded-[14px] bg-surface-card px-2 text-xs/[18px] font-medium text-label-secondary"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              </TableCell>
              <TableCell className={cn(bodyCell, "text-label-secondary")}>
                {describeNotices(contact.notices)}
              </TableCell>
              {showActions ? (
                <TableCell className={bodyCell}>
                  <ContactRowMenu
                    contact={contact}
                    canUpdate={canUpdate}
                    canDelete={canDelete}
                    isRemoving={remove.isPending && remove.variables === contact.uuid}
                    onEdit={onEdit}
                    onRemove={onRemove}
                  />
                </TableCell>
              ) : null}
            </TableRow>
          ))
        )}
      </TableBody>
    </GridTable>
  );
}
