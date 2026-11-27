"use client";

import { useCallback, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  autoWorkOrderFormDefaults,
  autoWorkOrderFormSchema,
  formatWoMoney,
  getWorkOrderUnitUnresolvedError,
  totalsDisagree,
  useCreateWorkOrderAutoMutation,
  type AutoWorkOrderFormValues,
} from "@/features/work-orders";
import { useUploadFiles } from "@/shared/hooks";
import {
  companyUuidParams,
  useSingleCompanyId,
  useResetOnCompanyChange,
  useTargetCompanyUuid,
} from "@/shared/tenancy";
import {
  CompanyField,
  CreatePageCard,
  CreatePageFooter,
  EditEntityField,
  UploadDropzone,
  setCompanyChoiceError,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
  showWarningToast,
  useScopedRouter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

/** The controls a 422 entry can be pinned to; driver and procedure have none here. */
const FORM_FIELDS = ["vendor_uuid", "truck_uuid", "trailer_uuid"] as const;
type FormField = (typeof FORM_FIELDS)[number];
const isFormField = (field: string): field is FormField =>
  (FORM_FIELDS as readonly string[]).includes(field);

/**
 * Auto Create tab — upload the shop's invoice (a photo of a thermal receipt
 * counts) and let the backend read the work order off it: the invoice and WO
 * numbers, the shop's location, the service date, the odometer, the tax and
 * every parts/labour line, with the files attached to the record.
 *
 * The file is the only thing asked for. Vendor, unit, driver and procedure are
 * read off the page and matched against the company's rows — exactly and
 * uniquely, never by a guess. The vendor picker stays as an override, since a
 * shop's name is the match most likely to be ambiguous; a uuid that is sent
 * wins outright and the document is not consulted for that field.
 *
 * A work order must name its unit, so when neither a truck nor a trailer can be
 * resolved the endpoint answers 422 `work_order_unit_unresolved`. That is when
 * the truck and trailer pickers appear: the backend's own sentence is pinned to
 * the control it is about, and submitting again re-posts the same files — they
 * never leave state — with the picked uuid filled in.
 *
 * Totals are computed from the extracted lines rather than copied from the
 * printed total, so the created work order is worth a read before it is
 * approved — which is where this tab sends you. When the two disagree (the
 * printed one rides on `X-Invoice-Printed-Total`) a warning says so.
 *
 * Under several selected companies the company is asked first: the invoice is
 * matched against that company's rows only (`company_uuid` on the multipart
 * body), and the fallback unit pickers list its units.
 */
export function AutoCreateForm({
  switcher,
  onCancel,
}: {
  switcher: ReactNode;
  onCancel: () => void;
}) {
  const router = useScopedRouter();
  const canCreate = useCan(PERMISSIONS.WORK_ORDER_CREATE);
  const createAuto = useCreateWorkOrderAutoMutation();
  // Flips once the endpoint says it could not tell the unit, and stays on: the
  // operator may still want to change the pick after a second failure.
  const [needsUnit, setNeedsUnit] = useState(false);
  const singleCompanyId = useSingleCompanyId();

  const form = useForm<AutoWorkOrderFormValues>({
    resolver: zodResolver(autoWorkOrderFormSchema),
    defaultValues: autoWorkOrderFormDefaults,
    mode: "all",
  });
  const { control, handleSubmit, setError, setValue, formState } = form;
  const { isSubmitting, isValid } = formState;
  const companyUuid = useTargetCompanyUuid(useWatch({ control, name: "company_uuid" }) || null);

  // A unit picked for one company is a 400 under another, so the operator's
  // company change (not the field's own preset) empties the fallback pickers.
  useResetOnCompanyChange(form, ["truck_uuid", "trailer_uuid"], "");

  const files = useUploadFiles({
    // Always revalidate: the dropzone is not a registered input, so without
    // this the attachment rule stays unchecked and the footer's button reads a
    // stale `isValid` until some other field happens to change.
    onFilesChange: (next) => setValue("files", next, { shouldValidate: true }),
    accept: "application/pdf,image/*",
  });

  const onSubmit = useCallback(
    async (values: AutoWorkOrderFormValues) => {
      try {
        const { workOrder: created, printedTotal } = await createAuto.mutateAsync({
          files: files.getValidFiles(),
          // Empty means "whatever the invoice says" — an empty string would be
          // sent as a form field and read as an override to nothing.
          vendor_uuid: values.vendor_uuid || undefined,
          truck_uuid: values.truck_uuid || undefined,
          trailer_uuid: values.trailer_uuid || undefined,
          ...companyUuidParams(values.company_uuid, singleCompanyId),
        });

        showSuccessToast("Work order created from the invoice");
        // The total is computed from the extracted lines, never copied off the
        // page — so a gap between the two means a line was misread or missed,
        // and the detail page this lands on is where it gets fixed.
        if (totalsDisagree(printedTotal, created.total_cost)) {
          showWarningToast(
            `The invoice prints ${formatWoMoney(printedTotal)}, but the lines add up to ${formatWoMoney(created.total_cost)} — check the line items.`,
          );
        }
        router.push(`/fleet/work-orders/${created.uuid}`);
      } catch (error: unknown) {
        const unresolved = getWorkOrderUnitUnresolvedError(error);
        if (!unresolved) {
          if (!setCompanyChoiceError(error, setError)) {
            showApiErrorToast(error, "Could not create the work order from this invoice.");
          }
          return;
        }

        setNeedsUnit(true);
        // Only what the page named and we could not place is an error on a
        // control. "The document does not name a trailer" is not one — picking
        // a truck settles the work order and the trailer may stay empty.
        for (const entry of [...unresolved.fields, ...unresolved.unresolved]) {
          if (!isFormField(entry.field)) continue;
          if (entry.status !== "not_found" && entry.status !== "ambiguous") continue;
          setError(entry.field, { type: "server", message: entry.detail });
        }
        showErrorToast(
          unresolved.message || "Could not tell which truck or trailer this invoice is for.",
        );
      }
    },
    [createAuto, files, router, setError, singleCompanyId],
  );

  return (
    <Form {...form}>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex min-h-0 w-full flex-1 flex-col"
        noValidate
      >
        <CreatePageCard>
          {switcher}

          <div className="flex w-full flex-col gap-1.5">
            <CompanyField variant="floating" />
            <EditEntityField
              control={control}
              name="vendor_uuid"
              label="Vendor"
              entityType="vendor"
            />

            {needsUnit ? (
              <>
                <EditEntityField
                  control={control}
                  name="truck_uuid"
                  label="Truck"
                  entityType="truck"
                  // A work order records the unit that went in — one already out
                  // with a driver is the normal case, not an unpickable one.
                  params={{ companyUuid, allowUnavailable: true }}
                  disabled={!companyUuid}
                />
                <EditEntityField
                  control={control}
                  name="trailer_uuid"
                  label="Trailer"
                  entityType="trailer"
                  params={{ companyUuid, allowUnavailable: true }}
                  disabled={!companyUuid}
                />
                <p className="text-xs text-label-secondary">
                  The invoice did not settle which unit this is for — pick a truck or a trailer and
                  submit again. The file stays attached.
                </p>
              </>
            ) : null}

            <UploadDropzone
              files={files}
              title="Add file"
              caption="Select a PDF or a photo of the shop invoice, or drag & drop"
            />
          </div>
        </CreatePageCard>

        {canCreate ? (
          <CreatePageFooter
            submitLabel="Next"
            withArrow
            disabled={isSubmitting || !isValid}
            isSubmitting={isSubmitting}
            onCancel={onCancel}
          />
        ) : null}
      </form>
    </Form>
  );
}
