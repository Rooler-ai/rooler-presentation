"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";

import { SITE_ROLES, type SiteRead, type SiteRole } from "@/entities/site";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import {
  companySiteFormSchema,
  type CompanySiteFormValues,
  type CompanySiteLocationMode,
} from "@/shared/schemas";
import { useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import {
  CompanyField,
  EditEntityField,
  EditSelectField,
  EditSwitchField,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  SegmentedControl,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
  showWarningToast,
} from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { IconAlertTriangle } from "@/shared/ui/icons";

import { useCreateSiteMutation, useUpdateSiteMutation } from "../hooks/use-site-mutations";
import {
  isOshaSelected,
  NO_COORDINATES_MESSAGE,
  SITE_DEFAULT_NAICS,
  siteFormValuesToCreate,
  siteFormValuesToUpdate,
  siteToFormValues,
} from "../model/site-form";
import { siteTimezoneOptions } from "../model/timezones";

const FORM_ID = "company-site-form";

const LOCATION_OPTIONS: ReadonlyArray<{ value: CompanySiteLocationMode; label: string }> = [
  { value: "address", label: "Address" },
  { value: "coordinates", label: "Coordinates" },
  { value: "place", label: "Saved place" },
];

const digitsOnly = (raw: string) => raw.replace(/\D/g, "");
const coordinateChars = (raw: string) => raw.replace(/[^\d.-]/g, "");

/**
 * Which field a 409 belongs to: a duplicate name ("There's already a site
 * named …") or a role still in use ("The home terminal role is still in use:
 * …"). Anything else stays a toast.
 */
const conflictField = (message: string): "name" | "roles" | null => {
  if (/already a site named/i.test(message)) return "name";
  if (/role is still in use/i.test(message)) return "roles";
  return null;
};

/**
 * Create / edit a company site (Administration › Sites): its name, roles,
 * where it is (an address Rooler finds on the map, exact coordinates, or one
 * of the organization's saved places), time zone, notes, and — with the OSHA
 * role — the NAICS code and the small-company exemption. Under several
 * companies a create asks which company the site belongs to. Mount it only
 * while open (the parent keys it), so each opening starts from the row.
 */
export function SiteFormDialog({
  site,
  open,
  onOpenChange,
}: {
  /** The site to edit; `null` creates one. */
  site: SiteRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useCreateSiteMutation();
  const update = useUpdateSiteMutation();
  const pending = create.isPending || update.isPending;
  const singleCompanyId = useSingleCompanyId();
  const requireCompany = !site && !singleCompanyId;
  const [formError, setFormError] = useState<string | null>(null);

  const schema = useMemo(() => companySiteFormSchema(requireCompany), [requireCompany]);
  const form = useForm<CompanySiteFormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<CompanySiteFormValues>,
    defaultValues: siteToFormValues(site),
  });
  const timezoneOptions = useMemo(() => siteTimezoneOptions(site?.timezone), [site?.timezone]);
  const roles = useWatch({ control: form.control, name: "roles" });
  const locationMode = useWatch({ control: form.control, name: "location_mode" });
  const showOsha = isOshaSelected(roles ?? []);

  const onError = (error: unknown) => {
    if (setCompanyChoiceError(error, form.setError)) return;
    const status = httpStatusOf(error);
    if (status === 409) {
      const message = getApiErrorMessage(error, "Check the site details.");
      const field = conflictField(message);
      if (field) {
        form.setError(field, { type: "server", message });
        return;
      }
      showApiErrorToast(error, "Couldn't save the site.");
      return;
    }
    // 422: "… isn't a time zone.", "Enter the site's address (or pick an existing place).", …
    if (status === 422) {
      setFormError(getApiErrorMessage(error, "Check the site details."));
      return;
    }
    showApiErrorToast(error, "Couldn't save the site.");
  };

  const onSaved = (saved: SiteRead, message: string) => {
    showSuccessToast(message);
    if (saved.has_coordinates === false) showWarningToast(NO_COORDINATES_MESSAGE);
    onOpenChange(false);
  };

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    if (site) {
      const body = siteFormValuesToUpdate(values, site);
      if (Object.keys(body).length === 0) {
        onOpenChange(false);
        return;
      }
      update.mutate(
        { siteUuid: site.uuid, body },
        { onSuccess: (saved) => onSaved(saved, "Site saved."), onError },
      );
      return;
    }
    create.mutate(
      withCompanyUuid(siteFormValuesToCreate(values), values.company_uuid, singleCompanyId),
      { onSuccess: (saved) => onSaved(saved, "Site added."), onError },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={site ? "Edit site" : "New site"}
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel={site ? "Save" : "Add site"}
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-2"
        >
          {/* Only a create picks a company, and only under several. */}
          {site ? null : <CompanyField variant="floating" disabled={pending} />}
          <EditTextField
            control={form.control}
            name="name"
            label="Name"
            required
            disabled={pending}
          />

          <RolesField control={form.control} disabled={pending} />

          <div className="flex flex-col gap-2 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-sm font-medium text-label">Location</span>
              <SegmentedControl
                size="xs"
                ariaLabel="How to give the location"
                value={locationMode}
                onValueChange={(mode) => form.setValue("location_mode", mode)}
                options={LOCATION_OPTIONS}
              />
            </div>
            {site?.has_coordinates === false && locationMode !== "place" ? (
              <p
                role="status"
                className="flex items-start gap-2 rounded-xl bg-accent-orange/10 px-3 py-2 text-[13px]/5 text-label"
              >
                <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-orange" />
                {NO_COORDINATES_MESSAGE}
              </p>
            ) : null}
            {locationMode === "address" ? (
              <>
                <EditTextField
                  control={form.control}
                  name="street"
                  label="Street"
                  disabled={pending}
                />
                <div className="grid grid-cols-[1fr_90px] gap-2">
                  <EditTextField
                    control={form.control}
                    name="city"
                    label="City"
                    disabled={pending}
                  />
                  <EditTextField
                    control={form.control}
                    name="state"
                    label="State"
                    sanitize={(raw) => raw.toUpperCase()}
                    disabled={pending}
                  />
                </div>
                <div className="grid grid-cols-[1fr_90px] gap-2">
                  <EditTextField
                    control={form.control}
                    name="zip_code"
                    label="ZIP"
                    disabled={pending}
                  />
                  <EditTextField
                    control={form.control}
                    name="country"
                    label="Country"
                    sanitize={(raw) => raw.toUpperCase().slice(0, 2)}
                    disabled={pending}
                  />
                </div>
                {site?.place_uuid ? (
                  <p className="px-1 text-xs text-label-tertiary">
                    The address belongs to the site&apos;s place: dispatch stops at the same place
                    see the change too.
                  </p>
                ) : null}
              </>
            ) : locationMode === "coordinates" ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <EditTextField
                    control={form.control}
                    name="latitude"
                    label="Latitude"
                    inputMode="decimal"
                    sanitize={coordinateChars}
                    required
                    disabled={pending}
                  />
                  <EditTextField
                    control={form.control}
                    name="longitude"
                    label="Longitude"
                    inputMode="decimal"
                    sanitize={coordinateChars}
                    required
                    disabled={pending}
                  />
                </div>
                <p className="px-1 text-xs text-label-tertiary">
                  Exact coordinates: Rooler uses them as they are, with no map lookup.
                </p>
              </>
            ) : (
              <>
                <EditEntityField
                  control={form.control}
                  name="place_uuid"
                  label="Place"
                  entityType="place"
                  required
                  disabled={pending}
                />
                <p className="px-1 text-xs text-label-tertiary">
                  One of your organization&apos;s places, such as a yard dispatch already uses as a
                  stop. The site takes its address and coordinates.
                </p>
              </>
            )}
          </div>

          <EditSelectField
            control={form.control}
            name="timezone"
            label="Time zone"
            options={timezoneOptions}
            disabled={pending}
          />
          <EditTextareaField
            control={form.control}
            name="notes"
            label="Notes"
            placeholder="Gate code, parking rules"
            disabled={pending}
          />

          {showOsha ? (
            <>
              <EditTextField
                control={form.control}
                name="naics_code"
                label="NAICS code"
                inputMode="numeric"
                sanitize={digitsOnly}
                placeholder={site ? undefined : `${SITE_DEFAULT_NAICS} (default)`}
                disabled={pending}
              />
              <EditSwitchField
                control={form.control}
                name="is_exempt_small"
                label="Small-company exemption"
                description="10 or fewer employees all last year: no OSHA log or summary."
                disabled={pending}
              />
            </>
          ) : null}
          <EditSwitchField control={form.control} name="active" label="Active" disabled={pending} />
          {formError ? (
            <p role="alert" className="text-[13px]/5 text-accent-red">
              {formError}
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}

/** The roles as a checkbox list, each with its one-line description. At least one. */
function RolesField({
  control,
  disabled,
}: {
  control: ReturnType<typeof useForm<CompanySiteFormValues>>["control"];
  disabled: boolean;
}) {
  return (
    <FormField
      control={control}
      name="roles"
      render={({ field }) => {
        const selected = (field.value ?? []) as SiteRole[];
        const toggle = (role: SiteRole, checked: boolean) =>
          field.onChange(checked ? [...selected, role] : selected.filter((r) => r !== role));
        return (
          <FormItem className="flex flex-col gap-1 pt-1">
            <span className="px-1 text-sm font-medium text-label">
              Roles <span className="text-accent-red">*</span>
            </span>
            <div className="flex flex-col divide-y divide-line rounded-xl border border-line bg-surface">
              {SITE_ROLES.map((info) => {
                const id = `site-role-${info.value}`;
                return (
                  <label
                    key={info.value}
                    htmlFor={id}
                    className="flex cursor-pointer items-start gap-3 px-3 py-2.5"
                  >
                    <Checkbox
                      id={id}
                      className="mt-0.5"
                      checked={selected.includes(info.value)}
                      onCheckedChange={(checked) => toggle(info.value, checked === true)}
                      disabled={disabled}
                    />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-sm font-medium text-label">{info.label}</span>
                      <span className="text-xs text-label-secondary">{info.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
