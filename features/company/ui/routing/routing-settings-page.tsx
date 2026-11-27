"use client";

import { useEffect, useId, useRef } from "react";
import { Controller, useForm, useFormContext } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { RoutingConfigRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Switch } from "@/shared/ui/components/switch";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsPageHeader,
  SettingsSaveBar,
  SettingsSection,
} from "@/shared/ui/settings-page";

import { useRoutingConfigQuery } from "../../hooks/use-routing-config-query";
import { useSaveRoutingConfigMutation } from "../../hooks/use-routing-config-mutation";
import {
  AUTO_REROUTE_MODE_HINTS,
  AUTO_REROUTE_MODE_LABELS,
  AUTO_REROUTE_MODE_VALUES,
  routingConfigFormSchema,
  routingConfigFormValuesToUpsert,
  routingConfigToFormValues,
  type RoutingConfigFormValues,
} from "../../lib/routing-config-form.schema";

type Values = RoutingConfigFormValues;

function MileageEngineSection() {
  const { control } = useFormContext<Values>();
  const id = useId();
  return (
    <SettingsSection
      id="routing-mileage-engine"
      title="Mileage engine"
      description="How deadhead and loaded mileage are computed."
    >
      <FormFieldset>
        <Controller
          control={control}
          name="advanced_truck_routing"
          render={({ field }) => (
            <SettingRow
              label="Advanced truck routing"
              description="Compute deadhead and loaded mileage with HERE truck-aware routing instead of the default Google Routes."
              htmlFor={id}
              control={
                <Switch
                  id={id}
                  ref={field.ref}
                  size="lg"
                  checked={field.value}
                  onCheckedChange={(next) => field.onChange(Boolean(next))}
                  onBlur={field.onBlur}
                />
              }
            />
          )}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

function AutoRerouteSection() {
  const { control } = useFormContext<Values>();
  return (
    <SettingsSection
      id="routing-auto-reroute"
      title="Automatic reroute"
      description="What happens when live GPS confirms a truck has left its planned route."
    >
      <FormFieldset>
        <Controller
          control={control}
          name="auto_reroute_mode"
          render={({ field, fieldState }) => (
            <SettingRow
              label="Automatic reroute"
              description={AUTO_REROUTE_MODE_HINTS[field.value]}
              error={fieldState.error?.message}
              control={
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    ref={field.ref}
                    className="h-8 w-44"
                    aria-label="Automatic reroute mode"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AUTO_REROUTE_MODE_VALUES.map((mode) => (
                      <SelectItem key={mode} value={mode}>
                        {AUTO_REROUTE_MODE_LABELS[mode]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            />
          )}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

const SECTIONS = [
  { name: "routing-settings-mileage-engine", Section: MileageEngineSection },
  { name: "routing-settings-auto-reroute", Section: AutoRerouteSection },
] as const;

function RoutingSettingsForm({ config }: { config: RoutingConfigRead | null }) {
  const formId = useId();
  const canUpdate = useCan(PERMISSIONS.COMPANY_CONFIG_UPDATE);
  const save = useSaveRoutingConfigMutation();
  const isSaving = save.isPending;

  const form = useForm<Values>({
    resolver: zodResolver(routingConfigFormSchema),
    defaultValues: routingConfigToFormValues(config),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { isDirty } = form.formState;

  // A background refetch re-seeds a clean form only — unsaved edits are never wiped.
  const loaded = useRef(config);
  useEffect(() => {
    if (config === loaded.current || isDirty) return;
    loaded.current = config;
    form.reset(routingConfigToFormValues(config));
  }, [config, isDirty, form]);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const updated = await save.mutateAsync(routingConfigFormValuesToUpsert(values));
      loaded.current = updated;
      form.reset(routingConfigToFormValues(updated));
      showSuccessToast("Routing configuration saved.");
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not save the routing configuration");
    }
  });

  return (
    <SettingsFormLock locked={!canUpdate || isSaving}>
      <Form {...form}>
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3 pb-3">
          {SECTIONS.map(({ name, Section }) => (
            <ReportingBoundary key={name} name={name} variant="compact">
              <Section />
            </ReportingBoundary>
          ))}
        </form>
        {canUpdate ? (
          <SettingsSaveBar
            formId={formId}
            isDirty={isDirty}
            isSaving={isSaving}
            onDiscard={() => form.reset()}
          />
        ) : null}
      </Form>
    </SettingsFormLock>
  );
}

/**
 * Administration › Routing — the company's routing engine
 * (`GET`/`PUT /settings/company-configurations/routing`, a per-company singleton
 * under the route's `RequireSingleCompany`): the mileage source for loads and
 * what to do when live GPS shows a trip has left its planned route. One form
 * saved with the sticky Discard / Save bar; read-only without
 * `company_config:update`. A company that never saved one reads as `null` (the
 * 404) and gets the backend's defaults — that is data, not a failed read. The
 * form renders only from a successful read, so a Save never overwrites unknown
 * server state with defaults.
 */
export function RoutingSettingsPage() {
  const query = useRoutingConfigQuery();

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Routing configuration"
        description="How routes and mileage are computed for the company's loads and trips."
      />
      {/* Data first (`null` included): a failed background refetch keeps the data
          and must not unmount a dirty form. */}
      {query.data !== undefined ? (
        <RoutingSettingsForm config={query.data} />
      ) : query.isError ? (
        <CompactErrorFallback
          message="Couldn't load the routing configuration."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div className="flex flex-col gap-3" aria-busy>
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      )}
    </div>
  );
}
