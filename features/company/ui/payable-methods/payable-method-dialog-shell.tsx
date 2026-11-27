"use client";

import type { ReactNode } from "react";

import { ConfirmDialog } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";

import type { PayableMethod, PayableMethodsRead } from "@/shared/api/generated/models";

import type { PayableMethodFormValues } from "../../lib/payable-method-form.schema";
import type { PayableMethodEditForm } from "./use-payable-method-edit-form";

export const RequiredSuffix = () => (
  <span className="text-destructive" aria-hidden>
    {" "}
    *
  </span>
);

type MutatingFooterProps = {
  existing?: PayableMethodsRead;
  isSaving: boolean;
  isDeleting: boolean;
  onCancel: () => void;
  onRemoveClick: () => void;
};

const MutatingDialogFooter = ({
  existing,
  isSaving,
  isDeleting,
  onCancel,
  onRemoveClick,
}: MutatingFooterProps) => {
  const canUpdate = useCan(PERMISSIONS.COMPANY_CONFIG_UPDATE);
  return (
    <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
      <div className="flex flex-wrap gap-2">
        {existing ? (
          <Can permission={PERMISSIONS.COMPANY_CONFIG_DELETE}>
            <Button
              type="button"
              variant="destructive"
              disabled={isSaving || isDeleting}
              onClick={onRemoveClick}
            >
              Remove method
            </Button>
          </Can>
        ) : null}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={isSaving} onClick={onCancel}>
          Cancel
        </Button>
        {canUpdate ? (
          <Button type="submit" disabled={isSaving}>
            {isSaving ? (
              <>
                <Spinner className="me-2 size-4" aria-hidden />
                Saving…
              </>
            ) : (
              "Save"
            )}
          </Button>
        ) : null}
      </div>
    </DialogFooter>
  );
};

type RemoveAlertProps = {
  method: PayableMethod;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDeleting: boolean;
  onConfirm: () => void;
};

const RemovePayableMethodAlert = ({
  method,
  open,
  onOpenChange,
  isDeleting,
  onConfirm,
}: RemoveAlertProps) => {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={<>Remove {method}?</>}
      description="This deletes the saved configuration for this payable method for this company."
      confirmLabel="Remove"
      pendingLabel="Removing…"
      isPending={isDeleting}
      onConfirm={() => void onConfirm()}
    />
  );
};

type PayableMethodDialogShellProps<TValues extends PayableMethodFormValues> = {
  method: PayableMethod;
  /** Rendered inside the `dialogHintId` span of the dialog description. */
  hint: ReactNode;
  existing?: PayableMethodsRead;
  editForm: PayableMethodEditForm<TValues>;
  /** Per-method form fields, rendered between the header and the footer. */
  children: ReactNode;
};

/** Dialog chrome shared by all payable-method dialogs: header + hint, RHF form, footer, remove alert. */
export const PayableMethodDialogShell = <TValues extends PayableMethodFormValues>({
  method,
  hint,
  existing,
  editForm,
  children,
}: PayableMethodDialogShellProps<TValues>) => {
  const {
    form,
    dialogHintId,
    deleteAlertOpen,
    setDeleteAlertOpen,
    handleClose,
    handleSubmit,
    handleConfirmDelete,
    isSaving,
    isDeleting,
  } = editForm;

  return (
    <>
      <Dialog
        open
        onOpenChange={(nextOpen) => {
          if (!nextOpen) handleClose();
        }}
      >
        <DialogContent className="max-h-[90vh] gap-0 overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{method}</DialogTitle>
            <DialogDescription>
              <span id={dialogHintId}>{hint}</span>
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-4" noValidate>
              {children}

              <MutatingDialogFooter
                existing={existing}
                isSaving={isSaving}
                isDeleting={isDeleting}
                onCancel={handleClose}
                onRemoveClick={() => setDeleteAlertOpen(true)}
              />
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <RemovePayableMethodAlert
        method={method}
        open={deleteAlertOpen}
        onOpenChange={setDeleteAlertOpen}
        isDeleting={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
};
