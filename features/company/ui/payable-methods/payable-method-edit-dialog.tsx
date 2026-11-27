"use client";

import type { PayableMethod, PayableMethodsRead } from "@/shared/api/generated/models";

import {
  achPayableFormSchema,
  cashPayableFormSchema,
  getAchPayableFormDefaults,
  getCashPayableFormDefaults,
  getQuickPayPayableFormDefaults,
  getZellePayableFormDefaults,
  quickPayPayableFormSchema,
  zellePayableFormSchema,
} from "../../lib/payable-method-form.schema";
import { AchPayableFields } from "./ach-payable-fields";
import { CashPayableFields } from "./cash-payable-fields";
import { PayableMethodDialogShell } from "./payable-method-dialog-shell";
import { QuickPayPayableFields } from "./quick-pay-payable-fields";
import { usePayableMethodEditForm } from "./use-payable-method-edit-form";
import { ZellePayableFields } from "./zelle-payable-fields";

export type PayableMethodEditDialogProps = {
  method: PayableMethod;
  existing?: PayableMethodsRead;
  onClose: () => void;
};

const AchPayableMethodEditDialog = ({
  existing,
  onClose,
}: Omit<PayableMethodEditDialogProps, "method">) => {
  const editForm = usePayableMethodEditForm({
    method: "ACH",
    schema: achPayableFormSchema,
    getDefaults: getAchPayableFormDefaults,
    existing,
    onClose,
  });

  return (
    <PayableMethodDialogShell
      method="ACH"
      hint="Enter the routing and account numbers payers should use for ACH. Both fields are required."
      existing={existing}
      editForm={editForm}
    >
      <AchPayableFields
        control={editForm.form.control}
        isSaving={editForm.isSaving}
        dialogHintId={editForm.dialogHintId}
      />
    </PayableMethodDialogShell>
  );
};

const ZellePayableMethodEditDialog = ({
  existing,
  onClose,
}: Omit<PayableMethodEditDialogProps, "method">) => {
  const editForm = usePayableMethodEditForm({
    method: "Zelle",
    schema: zellePayableFormSchema,
    getDefaults: getZellePayableFormDefaults,
    existing,
    onClose,
  });

  return (
    <PayableMethodDialogShell
      method="Zelle"
      hint="Enter email or phone number payers use for Zelle. At least one field is required."
      existing={existing}
      editForm={editForm}
    >
      <ZellePayableFields
        control={editForm.form.control}
        isSaving={editForm.isSaving}
        dialogHintId={editForm.dialogHintId}
      />
    </PayableMethodDialogShell>
  );
};

const QuickPayPayableMethodEditDialog = ({
  existing,
  onClose,
}: Omit<PayableMethodEditDialogProps, "method">) => {
  const editForm = usePayableMethodEditForm({
    method: "QuickPay",
    schema: quickPayPayableFormSchema,
    getDefaults: getQuickPayPayableFormDefaults,
    existing,
    onClose,
  });

  return (
    <PayableMethodDialogShell
      method="QuickPay"
      hint="Enter QuickPay instructions or details payers need to complete payment."
      existing={existing}
      editForm={editForm}
    >
      <QuickPayPayableFields
        control={editForm.form.control}
        isSaving={editForm.isSaving}
        dialogHintId={editForm.dialogHintId}
      />
    </PayableMethodDialogShell>
  );
};

const CashPayableMethodEditDialog = ({
  existing,
  onClose,
}: Omit<PayableMethodEditDialogProps, "method">) => {
  const editForm = usePayableMethodEditForm({
    method: "Cash",
    schema: cashPayableFormSchema,
    getDefaults: getCashPayableFormDefaults,
    existing,
    onClose,
    submitMayDelete: true,
    submitValues: async (values, { saveMethod, removeMethod, close }) => {
      if (!values.enabled) {
        if (existing) await removeMethod();
        close();
        return;
      }
      await saveMethod(values);
    },
  });

  return (
    <PayableMethodDialogShell
      method="Cash"
      hint="Turn Cash on or off for this company."
      existing={existing}
      editForm={editForm}
    >
      <CashPayableFields
        control={editForm.form.control}
        isSaving={editForm.isSaving}
        dialogHintId={editForm.dialogHintId}
      />
    </PayableMethodDialogShell>
  );
};

export const PayableMethodEditDialog = ({
  method,
  existing,
  onClose,
}: PayableMethodEditDialogProps) => {
  switch (method) {
    case "ACH":
      return <AchPayableMethodEditDialog existing={existing} onClose={onClose} />;
    case "Zelle":
      return <ZellePayableMethodEditDialog existing={existing} onClose={onClose} />;
    case "QuickPay":
      return <QuickPayPayableMethodEditDialog existing={existing} onClose={onClose} />;
    case "Cash":
      return <CashPayableMethodEditDialog existing={existing} onClose={onClose} />;
    default: {
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
};
