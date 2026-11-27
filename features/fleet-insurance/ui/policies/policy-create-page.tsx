"use client";

import { useMemo, useState } from "react";
import {
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type Resolver,
  type UseFormSetValue,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import {
  insurancePolicyCreateFormSchema,
  type InsurancePolicyCoverageFormValues,
  type InsurancePolicyCreateFormValues,
  type InsurancePolicyEditFormValues,
} from "@/shared/schemas";
import {
  CompanyField,
  ScopedLink,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { DetailPageHeader } from "@/shared/ui/detail-page-header";
import { IconPlus } from "@/shared/ui/icons";

import { usePolicyMutations } from "../../hooks/use-policies";
import { INSURANCE_POLICIES_HREF, policyHref, UPLOAD_CERTIFICATE_HREF } from "../../lib/policies";
import {
  coverageFormLimits,
  emptyPolicyCoverageForm,
  emptyPolicyCreateForm,
  policyFormToCreate,
} from "../../lib/policies-form";
import { coverageKindLabel } from "../../model/types";
import { PolicyCoverageDialog } from "./policy-coverage-dialog";
import { PolicyCoveragesGrid, type PolicyCoverageRow } from "./policy-coverages-grid";
import { PolicyFormFields } from "./policy-form-fields";

const NOT_SET = "unset";
const orNull = (value: string) => (value && value !== NOT_SET ? value : null);

/**
 * Fleet › Insurance › Add policy: the policy with its coverages, sent as one
 * `POST /fleet/insurance/policies`. The coverages wait in this form until Save.
 */
export function PolicyCreatePage() {
  const router = useScopedRouter();
  const singleCompanyId = useSingleCompanyId();
  const { create } = usePolicyMutations();

  const form = useForm<InsurancePolicyCreateFormValues>({
    resolver: zodResolver(
      insurancePolicyCreateFormSchema,
    ) as unknown as Resolver<InsurancePolicyCreateFormValues>,
    defaultValues: emptyPolicyCreateForm(),
  });
  const coverages = useFieldArray({ control: form.control, name: "coverages" });
  const chosenCompany = useWatch({ control: form.control, name: "company_uuid" });
  const companyUuid = chosenCompany || singleCompanyId || null;

  /** The dialog's values, and which row they replace (`null` = a new one). */
  const [draft, setDraft] = useState<{
    values: InsurancePolicyCoverageFormValues;
    index: number | null;
  } | null>(null);

  const rows = useMemo<PolicyCoverageRow[]>(
    () =>
      coverages.fields.map((field) => ({
        id: field.id,
        label: coverageKindLabel(field.kind),
        limits: coverageFormLimits(field),
        deductible: field.deductible || null,
        scheduleType: orNull(field.schedule_type),
        coversUnits: orNull(field.covers_units),
        claimsEmail: field.claims_email || null,
        active: field.active,
      })),
    [coverages.fields],
  );

  const onSubmit = (values: InsurancePolicyCreateFormValues) => {
    create.mutate(
      withCompanyUuid(policyFormToCreate(values), values.company_uuid, singleCompanyId),
      {
        onSuccess: (policy) => {
          showSuccessToast("Policy added");
          router.push(policyHref(policy.uuid));
        },
        onError: (error) => {
          if (!setCompanyChoiceError(error, form.setError)) {
            showApiErrorToast(error, "Couldn't add the policy.");
          }
        },
      },
    );
  };

  const coveragesError =
    form.formState.errors.coverages?.root?.message ?? form.formState.errors.coverages?.message;

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col bg-surface md:-mx-6 lg:-mx-8 lg:-my-6">
      <DetailPageHeader title="Add policy" backHref={INSURANCE_POLICIES_HREF}>
        <Button asChild variant="outline" className="h-9 rounded-[10px]">
          <ScopedLink href={UPLOAD_CERTIFICATE_HREF}>Upload a certificate instead</ScopedLink>
        </Button>
      </DetailPageHeader>

      <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 pt-4">
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex w-full max-w-[848px] flex-col"
          >
            <div className="flex w-full flex-col gap-1.5 rounded-2xl border border-line bg-surface-card px-4 py-6 sm:px-8">
              <CompanyField variant="floating" disabled={create.isPending} />
              <PolicyFormFields
                // The create form's values are a superset of the shared fields'.
                control={form.control as unknown as Control<InsurancePolicyEditFormValues>}
                setValue={
                  form.setValue as unknown as UseFormSetValue<InsurancePolicyEditFormValues>
                }
                policy={null}
                companyUuid={companyUuid}
                disabled={create.isPending}
              />

              <div className="flex items-center justify-between pt-2">
                <p className="text-sm/5 font-semibold text-label">Coverages</p>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-[10px]"
                  onClick={() => setDraft({ values: emptyPolicyCoverageForm(), index: null })}
                >
                  <IconPlus className="size-4" aria-hidden="true" />
                  Add coverage
                </Button>
              </div>
              {rows.length > 0 ? (
                <PolicyCoveragesGrid
                  rows={rows}
                  onEdit={(id) => {
                    const index = coverages.fields.findIndex((field) => field.id === id);
                    const values = form.getValues(`coverages.${index}`);
                    if (values) setDraft({ values, index });
                  }}
                  onRemove={(id) =>
                    coverages.remove(coverages.fields.findIndex((field) => field.id === id))
                  }
                />
              ) : (
                <p className="text-sm/5 text-label-secondary">
                  A policy needs at least one coverage.
                </p>
              )}
              {coveragesError ? (
                <p className="text-sm/5 font-medium text-accent-red">{coveragesError}</p>
              ) : null}
            </div>

            <div className="flex w-full items-center justify-end gap-2 py-4">
              <Button
                type="button"
                variant="outline"
                className="h-9 min-w-[120px] rounded-xl px-4"
                onClick={() => router.push(INSURANCE_POLICIES_HREF)}
                disabled={create.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-9 min-w-[120px] rounded-xl px-4"
                disabled={create.isPending}
              >
                {create.isPending ? <Spinner className="size-4" /> : "Save"}
              </Button>
            </div>
          </form>
        </Form>
      </div>

      <PolicyCoverageDialog
        initial={draft?.values ?? null}
        isNew={draft?.index === null}
        onOpenChange={(open) => {
          if (!open) setDraft(null);
        }}
        onSubmit={(values) => {
          if (draft?.index != null) coverages.update(draft.index, values);
          else coverages.append(values);
          form.clearErrors("coverages");
          setDraft(null);
        }}
      />
    </div>
  );
}
