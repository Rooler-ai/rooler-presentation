"use client";

import { useState } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";
import { IconMessagePlusSquare } from "@/shared/ui/icons";
import { NotesSection } from "@/shared/ui/notes";

import type { EmployeePayLineRef } from "../hooks/use-employee-pay-query";
import { LineActivity } from "./line-activity";

/** The notes owner of an employee's statement (BAC-547), keyed by the statement uuid. */
const OWNER_TYPE = "employee_pay_statements" as const;

type NotesTab = "notes" | "activity";

/**
 * "Notes & Activity" of a statement — the dialog the notes button of a
 * driver's statement opens, built the same way: Notes | Activity under one
 * title, "Add note" in the footer driving the notes composer (so the footer
 * hides while composing — the composer owns Create / Cancel then).
 *
 * Notes is the thread of core notes owned by the statement, each with its
 * author and time, allowed on a settled statement too; writing one takes
 * `employee_pay:update` on top of `note:create`. Activity is everything done
 * to the statement, newest first (`…/activity`, not the core timeline).
 *
 * The line's own `note` field is not here: it is the remark printed on the
 * PDF, kept with the pay ("Edit pay").
 *
 * Mounted while open (the host renders it on demand).
 */
export function StatementNotesDialog({
  onClose,
  statementUuid,
  lineRef,
}: {
  onClose: () => void;
  statementUuid: string;
  lineRef: EmployeePayLineRef;
}) {
  const [tab, setTab] = useState<NotesTab>("notes");
  const [creating, setCreating] = useState(false);
  const canUpdatePay = useCan(PERMISSIONS.EMPLOYEE_PAY_UPDATE);
  const canCreateNote = useCan(PERMISSIONS.NOTE_CREATE);
  const canAdd = canUpdatePay && canCreateNote;

  return (
    <FormModal
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="Notes & Activity"
      // A note being composed is not lost to a stray click outside.
      keepOnOutsidePress={creating}
      footer={
        creating ? undefined : (
          <div
            className={`flex w-full items-center ${
              tab === "notes" && canAdd ? "justify-between" : "justify-end"
            }`}
          >
            {tab === "notes" && canAdd ? (
              <Button className="h-9 rounded-xl" onClick={() => setCreating(true)}>
                <IconMessagePlusSquare className="mr-1.5 size-4" aria-hidden /> Add note
              </Button>
            ) : null}
            <Button variant="outline" className="h-9 rounded-xl" onClick={onClose}>
              Cancel
            </Button>
          </div>
        )
      }
    >
      <Tabs value={tab} onValueChange={(value) => setTab(value as NotesTab)}>
        <TabsList className="w-full">
          <TabsTrigger value="notes" className="flex-1">
            Notes
          </TabsTrigger>
          <TabsTrigger value="activity" className="flex-1">
            Activity
          </TabsTrigger>
        </TabsList>
        <TabsContent value="notes" className="mt-4 max-h-[420px] overflow-y-auto">
          <NotesSection
            ownerUuid={statementUuid}
            ownerType={OWNER_TYPE}
            hideAddButton
            isCreating={creating}
            onIsCreatingChange={setCreating}
          />
        </TabsContent>
        <TabsContent value="activity" className="mt-4 max-h-[420px] overflow-y-auto">
          <LineActivity lineRef={lineRef} />
        </TabsContent>
      </Tabs>
    </FormModal>
  );
}
