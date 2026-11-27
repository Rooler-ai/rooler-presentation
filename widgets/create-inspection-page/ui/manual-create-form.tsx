"use client";

import { useCallback, type ReactNode } from "react";
import { useForm, useWatch, type Control, type FieldErrors, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  DatesLocationStep,
  DriversEquipmentStep,
  FeesFindingsStep,
  inspectionFormValuesToCreate,
  useCreateInspectionMutation,
  type InspectionLockedField,
} from "@/features/inspection";
import { InspectionType } from "@/shared/api/generated/models";
import { firstFormErrorMessage } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import type { CreateInspectionFormValues } from "@/shared/schemas";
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

import {
  INSPECTION_UNIT_FIELDS,
  manualInspectionFormSchema,
  type ManualInspectionFormValues,
} from "../model/inspection-create-forms";
import { ViolationsSection } from "./inspection-grid-sections";

const DEFAULT_VALUES: ManualInspectionFormValues = {
  company_uuid: "",
  // The two required pickers start as "" rather than null — that is what an
  // emptied `EditEntityField` writes, so the schema sees one empty shape.
  first_driver_uuid: "",
  second_driver_uuid: null,
  truck_uuid: "",
  trailer_uuid: null,
  load_uuid: null,
  type: InspectionType.inspection,
  frequency: null,
  inspection_level: null,
  data_q: null,
  inspection_date: "",
  due_date: "",
  expires: "",
  court_date: "",
  court_time: "",
  location: "",
  city: "",
  state: "",
  note: "",
  violation_found: false,
  fee_is_percent: false,
  fee_value: "",
  violations: [],
};

export interface ManualCreateFormProps {
  switcher: ReactNode;
  onCancel: () => void;
  /** Seed values from the URL — a vehicle tab links here with its unit filled. */
  prefill?: Partial<CreateInspectionFormValues>;
  /** Prefilled fields the host owns; shown disabled. */
  lockedFields?: ReadonlyArray<InspectionLockedField>;
}

/**
 * Manual Create tab — the whole inspection on one card, in the order the form
 * dialog paged it: drivers & equipment, dates & location, fees & findings, then
 * the one grid the dialog has no room for — the cited violations. It is not
 * paged; the card grows and scrolls, so nothing hides behind a Next.
 *
 * The sections are the dialog's own step components, so the create page and the
 * edit modal keep asking for the same fields in the same shapes.
 */
export function ManualCreateForm({
  switcher,
  onCancel,
  prefill,
  lockedFields,
}: ManualCreateFormProps) {
  const router = useScopedRouter();
  const create = useCreateInspectionMutation();
  const canCreate = useCan(PERMISSIONS.INSPECTION_CREATE);

  const singleCompanyId = useSingleCompanyId();
  const form = useForm<ManualInspectionFormValues>({
    resolver: zodResolver(
      manualInspectionFormSchema,
    ) as unknown as Resolver<ManualInspectionFormValues>,
    defaultValues: { ...DEFAULT_VALUES, ...prefill },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { control, handleSubmit, setError, formState } = form;
  const isSubmitting = formState.isSubmitting || create.isPending;
  // The shared sections (also the edit dialog's steps) are typed to the plain
  // inspection values; this form is that shape plus `company_uuid`, which none
  // of them touches — `Control` is invariant, hence the one widening cast.
  const sectionControl = control as unknown as Control<CreateInspectionFormValues>;
  const companyUuid = useTargetCompanyUuid(useWatch({ control, name: "company_uuid" }) || null);
  // A pinned unit carries its company in on `?target_company=`; switching it
  // would orphan the pin.
  const hintedCompanyUuid = useTargetCompanyUuid();
  const companyLocked = Boolean(lockedFields?.length) && hintedCompanyUuid !== null;

  // A driver or unit picked for one company is a 400 under another, so the
  // operator's company change (not the field's own preset) empties the
  // pickers the host did not pin.
  useResetOnCompanyChange(
    form,
    INSPECTION_UNIT_FIELDS.filter((field) => !lockedFields?.includes(field)),
    "",
  );

  const onSubmit = useCallback(
    async (values: ManualInspectionFormValues) => {
      try {
        const created = await create.mutateAsync(
          withCompanyUuid(
            inspectionFormValuesToCreate(values),
            values.company_uuid,
            singleCompanyId,
          ),
        );
        showSuccessToast("Inspection created.");
        router.push(`/safety/inspection/${created.uuid}`);
      } catch (error: unknown) {
        if (!setCompanyChoiceError(error, setError)) showApiErrorToast(error);
      }
    },
    [create, router, setError, singleCompanyId],
  );

  /**
   * A submit blocked by validation sends nothing, which reads as a dead button
   * when the offending field is scrolled out of the card. Say what stopped it.
   */
  const onInvalid = useCallback((errors: FieldErrors<ManualInspectionFormValues>) => {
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

          <div className="flex w-full flex-col gap-4">
            <CompanyField variant="floating" disabled={companyLocked} />
            <DriversEquipmentStep
              control={sectionControl}
              lockedFields={lockedFields}
              companyUuid={companyUuid}
            />
            <DatesLocationStep control={sectionControl} />
            <FeesFindingsStep control={sectionControl} />
            <ViolationsSection control={sectionControl} />
          </div>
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
