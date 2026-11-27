"use client";

import { useCallback, useEffect, useId, useMemo, useRef, type ReactNode } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { PrefixRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsPillInput,
  SettingsSection,
} from "@/shared/ui/settings-page";

import {
  LOAD_INVOICE_PREFIX_FIELDS,
  prefixesFormSchema,
  prefixesFormValuesToUpsert,
  prefixesToFormValues,
  type PrefixFieldName,
  type PrefixesFormValues,
} from "../../lib/company-prefixes-form.schema";
import { useCompanyPrefixesQuery } from "../../hooks/use-company-prefixes-query";
import { usePutCompanyPrefixesMutation } from "../../hooks/use-company-prefixes-mutation";

type Values = PrefixesFormValues;

interface PrefixField {
  name: PrefixFieldName;
  label: string;
  placeholder: string;
  description: string;
}

/** One settings section over some of the company's prefixes (the row is shared). */
interface PrefixesSectionConfig {
  id: string;
  title: string;
  description: string;
  fields: readonly PrefixField[];
}

const LOAD_INVOICE_SECTION: PrefixesSectionConfig = {
  id: "company-prefixes",
  title: "Load & invoice prefixes",
  description: "Prefixes apply to this company only. Leave empty to clear.",
  fields: LOAD_INVOICE_PREFIX_FIELDS.map((name) =>
    name === "load_prefix"
      ? { name, label: "Load prefix", placeholder: "e.g. LD", description: "Up to 20 characters." }
      : {
          name,
          label: "Batch invoice prefix",
          placeholder: "e.g. INV",
          description: "Up to 20 characters.",
        },
  ),
};

const INCIDENT_FILE_SECTION: PrefixesSectionConfig = {
  id: "incident-file-prefix",
  title: "Numbering",
  description: "For this company only. A change applies to files opened afterwards.",
  fields: [
    {
      name: "incident_file_prefix",
      label: "Incident file prefix",
      placeholder: "IN",
      description:
        "Files are numbered IN-000001 by default. Inspection report numbers also use IN, so set another prefix (for example INC) to tell them apart.",
    },
  ],
};

const fieldNames = (config: PrefixesSectionConfig) => config.fields.map((field) => field.name);

function PrefixesFrame({
  config,
  action,
  children,
}: {
  config: PrefixesSectionConfig;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <SettingsSection
      id={config.id}
      title={config.title}
      description={config.description}
      action={action}
    >
      {children}
    </SettingsSection>
  );
}

function PrefixesForm({
  config,
  prefixes,
}: {
  config: PrefixesSectionConfig;
  prefixes: PrefixRead;
}) {
  const names = useMemo(() => fieldNames(config), [config]);
  const toFormValues = useCallback((row: PrefixRead) => prefixesToFormValues(row, names), [names]);
  const formId = useId();
  const putMutation = usePutCompanyPrefixesMutation();
  const canUpdate = useCan(PERMISSIONS.COMPANY_CONFIG_UPDATE);
  const isSaving = putMutation.isPending;

  const form = useForm<Values>({
    resolver: zodResolver(prefixesFormSchema(names)) as unknown as Resolver<Values>,
    defaultValues: toFormValues(prefixes),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { isDirty } = form.formState;

  // A background refetch re-seeds a clean form only — unsaved edits are never wiped.
  const loaded = useRef(prefixes);
  useEffect(() => {
    if (prefixes === loaded.current || isDirty) return;
    loaded.current = prefixes;
    form.reset(toFormValues(prefixes));
  }, [prefixes, isDirty, form, toFormValues]);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      const updated = await putMutation.mutateAsync(prefixesFormValuesToUpsert(values));
      loaded.current = updated;
      form.reset(toFormValues(updated));
      showSuccessToast("Prefixes saved.");
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not save prefixes");
    }
  });

  // Without company_config:update the inputs stay a read-only view and there is
  // nothing to save, so the Discard / Save pair is not rendered.
  const actions = canUpdate ? (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 px-4"
        disabled={!isDirty || isSaving}
        aria-label="Discard prefix changes"
        onClick={() => form.reset(toFormValues(loaded.current))}
      >
        Discard
      </Button>
      <Button
        type="submit"
        form={formId}
        className="h-9 rounded-[10px] px-4"
        disabled={!isDirty || isSaving}
        aria-label="Save prefixes"
      >
        {isSaving ? <Spinner className="size-4" aria-hidden /> : null}
        Save
      </Button>
    </>
  ) : null;

  return (
    <PrefixesFrame config={config} action={actions}>
      <SettingsFormLock locked={!canUpdate || isSaving}>
        <Form {...form}>
          <form id={formId} onSubmit={handleSubmit} noValidate>
            <FormFieldset>
              {config.fields.map((item) => (
                <Controller
                  key={item.name}
                  control={form.control}
                  name={item.name}
                  render={({ field, fieldState }) => {
                    const id = `${formId}-${item.name}`;
                    return (
                      <SettingRow
                        label={item.label}
                        description={item.description}
                        htmlFor={id}
                        error={fieldState.error?.message}
                        control={
                          <SettingsPillInput
                            ref={field.ref}
                            id={id}
                            name={field.name}
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            maxLength={20}
                            placeholder={item.placeholder}
                            invalid={Boolean(fieldState.error)}
                            inputClassName="w-28"
                          />
                        }
                      />
                    );
                  }}
                />
              ))}
            </FormFieldset>
          </form>
        </Form>
      </SettingsFormLock>
    </PrefixesFrame>
  );
}

function PrefixesContent({ config }: { config: PrefixesSectionConfig }) {
  const prefixesQuery = useCompanyPrefixesQuery();

  // Data first: a failed background refetch keeps the data and must not unmount a dirty form.
  if (prefixesQuery.data) return <PrefixesForm config={config} prefixes={prefixesQuery.data} />;

  return (
    <PrefixesFrame config={config}>
      {prefixesQuery.isError ? (
        <div className="p-3">
          <CompactErrorFallback
            message="Couldn't load the prefixes."
            onRetry={() => void prefixesQuery.refetch()}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-2 p-3" aria-busy>
          <Skeleton className="h-9 rounded-xl" />
          <Skeleton className="h-9 rounded-xl" />
        </div>
      )}
    </PrefixesFrame>
  );
}

/**
 * Administration › Accounting › Load & invoice prefixes — the company's prefix
 * singleton as one `SettingsSection`, saved on its own with the Discard / Save
 * pair in the section header. Read-only without `company_config:update`.
 */
export const CompanyPrefixesForm = () => (
  <ReportingBoundary name="company-prefixes" variant="compact">
    <PrefixesContent config={LOAD_INVOICE_SECTION} />
  </ReportingBoundary>
);

/**
 * Administration › Safety › Claim settings › Numbering — the incident file
 * number's prefix (`incident_file_prefix`, empty = `IN`; BAC-564 #17). The same
 * prefix row as the Accounting section; saving sends only this field.
 */
export const IncidentFilePrefixForm = () => (
  <ReportingBoundary name="incident-file-prefix" variant="compact">
    <PrefixesContent config={INCIDENT_FILE_SECTION} />
  </ReportingBoundary>
);
