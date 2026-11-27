"use client";

import { useMemo } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import { DepartmentMultiSelector } from "@/entities/department";
import { useCompanyRolesQuery } from "@/entities/role";
import { useDebouncedValue } from "@/shared/hooks";
import { EntitySelect, SegmentedControl } from "@/shared/ui";
import MultipleSelector, { type Option } from "@/shared/ui/components/multiselect";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconInfoCircle, IconUsers01 } from "@/shared/ui/icons";
import { SettingRow, SettingsSectionNotice } from "@/shared/ui/settings-page";

import { useAudienceSizeQuery } from "../hooks/use-announcement-authoring";
import { announcementFieldError } from "../model/api-errors";
import type { AnnouncementFormValues } from "../model/announcement-form";
import {
  AUDIENCE_KIND_LABELS,
  audienceFromForm,
  WEB_AUDIENCE_KINDS,
  type WebAudience,
  type WebAudienceKind,
} from "../model/audience";

const KIND_OPTIONS = WEB_AUDIENCE_KINDS.map((value) => ({
  value,
  label: AUDIENCE_KIND_LABELS[value],
}));

const PICKER_LABEL: Record<Exclude<WebAudienceKind, "organization">, string> = {
  companies: "Members with access to any of these companies",
  departments: "Members of any of these departments",
  roles: "Members holding any of these roles",
  users: "These people",
};

function RolesMultiSelect({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (uuids: string[]) => void;
  disabled?: boolean;
}) {
  const { all } = useCompanyRolesQuery();
  const options: Option[] = useMemo(
    () => all.map((role) => ({ value: role.uuid, label: role.name })),
    [all],
  );
  const selected = useMemo(
    () =>
      value.map(
        (uuid) => options.find((option) => option.value === uuid) ?? { value: uuid, label: "…" },
      ),
    [value, options],
  );
  return (
    <MultipleSelector
      value={selected}
      defaultOptions={options}
      onChange={(picked) => onChange(picked.map((option) => option.value))}
      placeholder="Pick roles…"
      disabled={disabled}
      hidePlaceholderWhenSelected
    />
  );
}

function AudiencePicker({
  kind,
  value,
  onChange,
  disabled,
}: {
  kind: Exclude<WebAudienceKind, "organization">;
  value: string[];
  onChange: (uuids: string[]) => void;
  disabled?: boolean;
}) {
  switch (kind) {
    case "companies":
      return (
        <EntitySelect
          entityType="company"
          multiple
          value={value}
          onChange={onChange}
          placeholder="Pick companies…"
          disabled={disabled}
        />
      );
    case "departments":
      return (
        <DepartmentMultiSelector
          value={value}
          onChange={onChange}
          placeholder="Pick departments…"
          disabled={disabled}
        />
      );
    case "roles":
      return <RolesMultiSelect value={value} onChange={onChange} disabled={disabled} />;
    case "users":
      return (
        <EntitySelect
          entityType="user"
          multiple
          value={value}
          onChange={onChange}
          placeholder="Pick people…"
          disabled={disabled}
        />
      );
  }
}

/** "Reaches N people" for the audience the form holds, debounced; the 422 naming an item inline. */
function AudienceSize({ audience }: { audience: WebAudience | null }) {
  const key = JSON.stringify(audience);
  const debouncedKey = useDebouncedValue(key, 400);
  const debounced = useMemo(
    () => (debouncedKey ? (JSON.parse(debouncedKey) as WebAudience | null) : null),
    [debouncedKey],
  );
  const size = useAudienceSizeQuery(debounced);

  if (!audience) return <span className="text-label-tertiary">Pick who it is for</span>;
  if (size.isError) {
    return (
      <span className="text-accent-red">
        {announcementFieldError(size.error)?.message ?? "Couldn't count the audience."}
      </span>
    );
  }
  if (size.isPending || key !== debouncedKey) return <Skeleton className="h-4 w-28 rounded" />;
  const n = size.data?.size ?? 0;
  return (
    <span className="text-label tabular-nums">
      Reaches {n} {n === 1 ? "person" : "people"}
    </span>
  );
}

/**
 * The Audience section's rows: Everyone / Companies / Departments / Roles /
 * People, the matching picker (a kind switch clears the picks), the live count
 * and the note that people in the driver role are never included.
 */
export function AudienceFields({ disabled }: { disabled?: boolean }) {
  const form = useFormContext<AnnouncementFormValues>();
  const kind = useWatch({ control: form.control, name: "audience_kind" });
  const uuids = useWatch({ control: form.control, name: "audience_uuids" });
  const uuidsError = form.formState.errors.audience_uuids?.message;
  const audience = audienceFromForm(kind, uuids ?? []);

  return (
    <>
      <SettingRow label="Who sees it" description="Only people in your organization.">
        <SegmentedControl
          value={kind}
          onValueChange={(next) => {
            form.setValue("audience_kind", next, { shouldDirty: true });
            form.setValue("audience_uuids", [], { shouldDirty: true });
            form.clearErrors("audience_uuids");
          }}
          options={KIND_OPTIONS}
          ariaLabel="Audience"
          className="max-w-full self-start overflow-x-auto"
        />
      </SettingRow>
      {kind !== "organization" ? (
        <SettingRow label={PICKER_LABEL[kind]} error={uuidsError}>
          <AudiencePicker
            key={kind}
            kind={kind}
            value={uuids ?? []}
            disabled={disabled}
            onChange={(next) =>
              form.setValue("audience_uuids", next, { shouldDirty: true, shouldValidate: true })
            }
          />
        </SettingRow>
      ) : null}
      <SettingRow
        label="Audience size"
        description="Counted now; it follows the organization as people join or leave."
        control={
          <span className="flex items-center gap-1.5 text-sm leading-5">
            <IconUsers01 aria-hidden className="size-4 text-label-secondary" />
            <AudienceSize audience={audience} />
          </span>
        }
      />
      <div className="px-3 py-2.5">
        <SettingsSectionNotice icon={<IconInfoCircle aria-hidden />}>
          People in the driver role never get these announcements, whatever the audience — drivers
          are reached through the driver app.
        </SettingsSectionNotice>
      </div>
    </>
  );
}
