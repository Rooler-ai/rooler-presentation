"use client";

import { useMemo } from "react";

import MultipleSelector, { type Option } from "@/shared/ui/components/multiselect";

import { VISIBILITY_FIELDS } from "../model/department-form-schema";
import type { DepartmentRead } from "../model/types";

/** The four member-visibility booleans, patched together as one PATCH payload. */
export interface VisibleFieldsExposure {
  expose_email: boolean;
  expose_phone: boolean;
  expose_timezone: boolean;
  expose_work_schedule: boolean;
}

const OPTIONS: Option[] = VISIBILITY_FIELDS.map(({ name, badge }) => ({
  value: name,
  label: badge,
}));

export interface VisibleFieldsCellProps {
  department: DepartmentRead;
  disabled?: boolean;
  /** Fired with the full exposure set whenever the selection actually changes. */
  onChange: (department: DepartmentRead, exposure: VisibleFieldsExposure) => void;
}

/**
 * Inline, editable "Visible Fields" cell — the shared `MultipleSelector` over the
 * four visibility toggles. Selecting/deselecting fires a PATCH immediately (via
 * `onChange`); no Edit form needed. Mirrors the inline `StatusSelector` pattern.
 */
export function VisibleFieldsCell({ department, disabled, onChange }: VisibleFieldsCellProps) {
  const selected: Option[] = useMemo(
    () =>
      VISIBILITY_FIELDS.filter(({ name }) => department[name]).map(({ name, badge }) => ({
        value: name,
        label: badge,
      })),
    [department],
  );

  const handleChange = (opts: Option[]) => {
    const chosen = new Set(opts.map((o) => o.value));
    const next: VisibleFieldsExposure = {
      expose_email: chosen.has("expose_email"),
      expose_phone: chosen.has("expose_phone"),
      expose_timezone: chosen.has("expose_timezone"),
      expose_work_schedule: chosen.has("expose_work_schedule"),
    };
    // Skip the PATCH when nothing changed (e.g. dropdown opened then closed).
    const unchanged =
      next.expose_email === Boolean(department.expose_email) &&
      next.expose_phone === Boolean(department.expose_phone) &&
      next.expose_timezone === Boolean(department.expose_timezone) &&
      next.expose_work_schedule === Boolean(department.expose_work_schedule);
    if (unchanged) return;
    onChange(department, next);
  };

  return (
    <MultipleSelector
      value={selected}
      defaultOptions={OPTIONS}
      onChange={handleChange}
      disabled={disabled}
      hidePlaceholderWhenSelected
      hideClearAllButton
      // Render the list in a portal so it overlays the table and isn't clipped.
      dropdownPortal
      placeholder="—"
      // Borderless inline look — matches the table's inline `StatusSelector`.
      className="min-h-8 rounded-md border-0 bg-transparent px-1 shadow-none transition-colors hover:bg-accent/50 focus-within:bg-accent/50 focus-within:ring-0"
      // Not an email field — fully suppress browser autofill. Chrome ignores
      // `autocomplete="off"`, so use `new-password` (the documented workaround
      // that disables autofill on a text input without any password UI). No
      // `name`/`id`/`type` is set, so nothing hints an email field to the browser.
      inputProps={{
        autoComplete: "new-password",
        autoCorrect: "off",
        autoCapitalize: "off",
        spellCheck: false,
      }}
      emptyIndicator={<p className="py-2 text-center text-sm text-muted-foreground">No fields.</p>}
    />
  );
}
