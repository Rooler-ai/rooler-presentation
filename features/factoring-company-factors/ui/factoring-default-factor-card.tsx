"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useSingleCompanyId } from "@/shared/tenancy";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormField } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingRow, SettingsSection } from "@/shared/ui/settings-page";

import { useCompanyFactorsListQuery } from "../hooks/use-company-factors-query";
import { useFactoringSettingsQuery } from "../hooks/use-factoring-settings-query";
import { useSaveFactoringSettingsMutation } from "../hooks/use-factoring-settings-mutation";

/** Select value of "No default" — a Radix Select item cannot carry `""`. */
const NO_DEFAULT = "__none__";

const defaultFactorFormSchema = z.object({ default_factor: z.string().min(1) });
type DefaultFactorFormValues = z.infer<typeof defaultFactorFormSchema>;

/**
 * Company settings → Factoring: the one selected company's default factor —
 * what its AR batches bill through when they name none. Unlike a card's
 * "Make default", it can also CLEAR the default ("No default"); a company
 * without one then has to pick a factor on every new batch (the batch create
 * answers 422 otherwise). Options are the organization's factors (org-wide).
 *
 * Under `RequireSingleCompany` (the factoring layout), so the company is
 * always known. Hidden without `company_factor:read` (the route also admits
 * factoring-integration readers); without `company_factor:update` it reads as text.
 */
export function FactoringDefaultFactorCard() {
  const companyUuid = useSingleCompanyId();
  const canRead = useCan(PERMISSIONS.COMPANY_FACTOR_READ);
  const canUpdate = useCan(PERMISSIONS.COMPANY_FACTOR_UPDATE);
  const settingsQuery = useFactoringSettingsQuery(companyUuid);
  const factorsQuery = useCompanyFactorsListQuery();
  const saveMutation = useSaveFactoringSettingsMutation();

  const savedValue = settingsQuery.data?.default_factor?.uuid ?? NO_DEFAULT;
  const form = useForm<DefaultFactorFormValues>({
    resolver: zodResolver(defaultFactorFormSchema),
    defaultValues: { default_factor: savedValue },
  });

  // Re-seed from the server whenever the saved value moves (a card's
  // "Make default" invalidates this singleton too).
  useEffect(() => {
    form.reset({ default_factor: savedValue });
  }, [form, savedValue]);

  if (!companyUuid || !canRead) return null;

  const factors = factorsQuery.data?.items ?? [];
  const companyName = settingsQuery.data?.company.name?.trim();
  const savedName = settingsQuery.data?.default_factor?.name;

  const onSubmit = form.handleSubmit(({ default_factor }) => {
    const defaultFactorUuid = default_factor === NO_DEFAULT ? null : default_factor;
    saveMutation.mutate(
      { companyUuid, defaultFactorUuid },
      {
        onSuccess: (updated) => {
          const subject = companyName ? ` for ${companyName}` : "";
          showSuccessToast(
            updated.default_factor
              ? `${updated.default_factor.name} is now the default factor${subject}.`
              : `No default factor${subject} — new batches must name one.`,
          );
        },
        onError: (error) => showApiErrorToast(error, "Could not save the default factor"),
      },
    );
  });

  const savedText = <p className="text-sm leading-5 text-label">{savedName ?? "No default"}</p>;

  return (
    <SettingsSection
      id="factoring-default-factor"
      title="Default factor"
      description={`New AR batches${companyName ? ` of ${companyName}` : ""} bill through this factor when they name none.`}
    >
      {settingsQuery.isLoading ? (
        <div className="p-3" aria-busy>
          <Skeleton className="h-9 rounded-xl" />
        </div>
      ) : settingsQuery.isError ? (
        <div className="p-3">
          <CompactErrorFallback
            message="Couldn't load the default factor."
            onRetry={() => void settingsQuery.refetch()}
          />
        </div>
      ) : !canUpdate ? (
        <SettingRow
          label="Factor"
          description="With “No default”, every new batch has to pick its factor."
          control={savedText}
        />
      ) : (
        <Form {...form}>
          <form onSubmit={(event) => void onSubmit(event)}>
            <FormField
              control={form.control}
              name="default_factor"
              render={({ field, fieldState }) => (
                <SettingRow
                  label="Factor"
                  description="With “No default”, every new batch has to pick its factor."
                  error={fieldState.error?.message}
                  control={
                    <>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={saveMutation.isPending}
                      >
                        <SelectTrigger
                          ref={field.ref}
                          className="h-8 w-56"
                          aria-label="Default factor"
                        >
                          <SelectValue placeholder="No default" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NO_DEFAULT}>No default</SelectItem>
                          {factors.map((factor) => (
                            <SelectItem key={factor.uuid} value={factor.uuid}>
                              {factor.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="submit"
                        className="h-8 rounded-[10px] px-3 shadow-none"
                        disabled={!form.formState.isDirty || saveMutation.isPending}
                      >
                        {saveMutation.isPending ? "Saving…" : "Save"}
                      </Button>
                    </>
                  }
                />
              )}
            />
          </form>
        </Form>
      )}
    </SettingsSection>
  );
}
