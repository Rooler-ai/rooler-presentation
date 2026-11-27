"use client";

import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { useEffect, useMemo, useState } from "react";
import { useForm, type DefaultValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {} from "lucide-react";
import type { ZodType } from "zod";

import type { PayableMethod, PayableMethodsRead } from "@/shared/api/generated/models";

import {
  payableMethodFormValuesToUpsert,
  type PayableMethodFormValues,
} from "../../lib/payable-method-form.schema";
import {
  usePutPayableMethodMutation,
  useDeletePayableMethodMutation,
} from "../../hooks/use-company-payable-methods-mutations";

const showPayableMutationError = (error: unknown) => {
  showApiErrorToast(error);
};

export type PayableMethodSubmitHelpers = {
  /** PUT the method (standard "saved" toast), then close the dialog. */
  saveMethod: (values: PayableMethodFormValues) => Promise<void>;
  /** DELETE the method (standard "removed" toast); does NOT close the dialog. */
  removeMethod: () => Promise<void>;
  close: () => void;
};

/** What `zodResolver` accepts here: any zod schema whose input and output are both `TValues`. */
type PayableFormSchema<TValues> = ZodType<TValues, TValues>;

export type UsePayableMethodEditFormOptions<TValues extends PayableMethodFormValues> = {
  method: PayableMethod;
  schema: PayableFormSchema<TValues>;
  getDefaults: (existing?: PayableMethodsRead) => TValues;
  existing?: PayableMethodsRead;
  onClose: () => void;
  /** Custom submit path (Cash saves or deletes based on the toggle). Defaults to `saveMethod`. */
  submitValues?: (values: TValues, helpers: PayableMethodSubmitHelpers) => Promise<void>;
  /** When the submit path itself may delete (Cash), deletion also counts as "saving". */
  submitMayDelete?: boolean;
};

/** RHF + zod state, defaults/reset and save/delete wiring shared by every payable-method dialog. */
export const usePayableMethodEditForm = <TValues extends PayableMethodFormValues>({
  method,
  schema,
  getDefaults,
  existing,
  onClose,
  submitValues,
  submitMayDelete = false,
}: UsePayableMethodEditFormOptions<TValues>) => {
  const putMutation = usePutPayableMethodMutation();
  const deleteMutation = useDeletePayableMethodMutation();
  const [deleteAlertOpen, setDeleteAlertOpen] = useState(false);

  const dialogHintId = `payable-${method}-hint`;
  const defaultValues = useMemo(() => getDefaults(existing), [getDefaults, existing]);

  const form = useForm<TValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues as DefaultValues<TValues>,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    form.reset(getDefaults(existing));
  }, [existing, form, getDefaults]);

  const handleClose = () => {
    setDeleteAlertOpen(false);
    onClose();
  };

  const saveMethod = async (values: PayableMethodFormValues) => {
    await putMutation.mutateAsync({
      method,
      data: payableMethodFormValuesToUpsert(method, values),
    });
    toast.success(`${method} saved.`);
    handleClose();
  };

  const removeMethod = async () => {
    await deleteMutation.mutateAsync(method);
    toast.success(`${method} removed.`);
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      if (submitValues) {
        await submitValues(values, { saveMethod, removeMethod, close: handleClose });
      } else {
        await saveMethod(values);
      }
    } catch (error: unknown) {
      showPayableMutationError(error);
    }
  });

  const handleConfirmDelete = async () => {
    try {
      await removeMethod();
      setDeleteAlertOpen(false);
      handleClose();
    } catch (error: unknown) {
      showPayableMutationError(error);
    }
  };

  const isSaving = putMutation.isPending || (submitMayDelete && deleteMutation.isPending);
  const isDeleting = deleteMutation.isPending;

  return {
    form,
    dialogHintId,
    deleteAlertOpen,
    setDeleteAlertOpen,
    handleClose,
    handleSubmit,
    handleConfirmDelete,
    isSaving,
    isDeleting,
  };
};

export type PayableMethodEditForm<TValues extends PayableMethodFormValues> = ReturnType<
  typeof usePayableMethodEditForm<TValues>
>;
