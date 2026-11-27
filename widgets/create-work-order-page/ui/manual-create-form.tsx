"use client";

import { useCallback, type ReactNode } from "react";
import { useForm, useWatch, type FieldErrors, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  useCreateWorkOrderMutation,
  workOrderFormDefaults,
  workOrderFormSchema,
  workOrderFormValuesToCreate,
  type WorkOrderFormValues,
} from "@/features/work-orders";
import { firstFormErrorMessage } from "@/shared/lib";
import { getDuplicateNumberError } from "@/shared/lib/errors";
import {
  useSingleCompanyId,
  useResetOnCompanyChange,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import {
  CompanyField,
  CreatePageCard,
  CreatePageFooter,
  setCompanyChoiceError,
  showApiErrorToast,
  useScopedRouter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

/** The pickers a company change empties: their rows belong to the old company. */
const UNIT_FIELDS = ["truck_uuid", "trailer_uuid", "driver_uuid", "secondary_driver_uuid"] as const;

import {
  EquipmentSection,
  LineItemsSection,
  ReferencesSection,
  ScheduleSection,
  ShopSection,
  WorkOrderSection,
} from "./work-order-form-sections";

/**
 * Manual Create tab — the whole `WorkOrderCreate` surface on one card: the work
 * order itself, then the unit it is for, the shop, the schedule and the shop's
 * paperwork. It is not paged; the card grows and scrolls.
 *
 * Equipment sits directly under the number because the asset is what makes the
 * record meaningful — it is also the one thing, with the type, that the backend
 * insists on. A successful save lands on the work
 * order's detail view, where the rest can be filled in.
 */
export function ManualCreateForm({
  switcher,
  onCancel,
}: {
  switcher: ReactNode;
  onCancel: () => void;
}) {
  const router = useScopedRouter();
  const canCreate = useCan(PERMISSIONS.WORK_ORDER_CREATE);
  const create = useCreateWorkOrderMutation();
  const singleCompanyId = useSingleCompanyId();

  const form = useForm<WorkOrderFormValues>({
    resolver: zodResolver(workOrderFormSchema) as unknown as Resolver<WorkOrderFormValues>,
    defaultValues: workOrderFormDefaults,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { control, handleSubmit, setError, setFocus, setValue, formState } = form;
  const isSubmitting = formState.isSubmitting || create.isPending;
  const companyUuid = useTargetCompanyUuid(useWatch({ control, name: "company_uuid" }) || null);

  // A unit, driver, procedure or shop site picked for one company is refused under another,
  // and the assignee must have access to the work order's company, so the
  // operator's company change (not the field's own preset) empties them.
  useResetOnCompanyChange(
    form,
    [...UNIT_FIELDS, "procedure_uuid", "assignee_uuid", "site_uuid"],
    "",
  );

  const onSubmit = useCallback(
    async (values: WorkOrderFormValues) => {
      try {
        const created = await create.mutateAsync(
          withCompanyUuid(
            workOrderFormValuesToCreate(values),
            values.company_uuid,
            singleCompanyId,
          ),
        );
        showSuccessToast("Work order created");
        router.push(`/fleet/work-orders/${created.uuid}`);
      } catch (error: unknown) {
        // A number someone else already used comes back as a 409 naming the
        // field — mark it and put the cursor there instead of a toast the user
        // has to translate into an edit.
        const duplicate = getDuplicateNumberError(error);
        if (duplicate?.field === "work_order_number") {
          setError("work_order_number", { type: "server", message: duplicate.message });
          setFocus("work_order_number");
          return;
        }
        if (!setCompanyChoiceError(error, setError)) showApiErrorToast(error);
      }
    },
    [create, router, setError, setFocus, singleCompanyId],
  );

  /**
   * A submit blocked by validation sends nothing, which reads as a dead button
   * when the offending field is scrolled out of the card. Say what stopped it.
   */
  const onInvalid = useCallback((errors: FieldErrors<WorkOrderFormValues>) => {
    showErrorToast(firstFormErrorMessage(errors) ?? "Check the highlighted fields");
  }, []);

  return (
    <Form {...form}>
      <form
        onSubmit={handleSubmit(onSubmit, onInvalid)}
        className="flex min-h-0 w-full flex-1 flex-col"
        noValidate
      >
        <CreatePageCard>
          {switcher}

          <CompanyField variant="floating" className="w-full" />
          <WorkOrderSection control={control} />
          <EquipmentSection control={control} companyUuid={companyUuid} />
          <ShopSection control={control} setValue={setValue} companyUuid={companyUuid} />
          <ScheduleSection control={control} setValue={setValue} />
          <LineItemsSection control={control} />
          <ReferencesSection control={control} />
        </CreatePageCard>

        {canCreate ? (
          <CreatePageFooter
            submitLabel="Create"
            disabled={isSubmitting}
            isSubmitting={isSubmitting}
            onCancel={onCancel}
          />
        ) : null}
      </form>
    </Form>
  );
}
