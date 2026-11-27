"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useFormContext, type FieldPath } from "react-hook-form";

import type { HiringPipelineSettingsFormValues } from "@/shared/schemas";

import type { SettingsWarnings } from "../lib";
import type { HiringPositionType, HiringSettingsRead } from "../model/types";

/**
 * What every section of the Hiring pipeline page reads besides the form
 * (`useFormContext<HiringPipelineSettingsFormValues>()`). Provided by
 * `HiringPipelineSettingsForm`; the sections never fetch the settings themselves.
 */
export type HiringSettingsPageContextValue = {
  scopeKey: string;
  positionType: HiringPositionType;
  /** The settings as last loaded / saved (read-only labels, locks, summary, warnings). */
  settings: HiringSettingsRead;
  /** The version the form was loaded from — sent as `base_version`. */
  baseVersion: number | null;
  /** `hiring_settings:update` — the page form's controls and the screening agency. */
  canEdit: boolean;
  /**
   * `!canEdit || isSaving` — the page form's controls are read-only. Sections wrap
   * their form controls in `FormFieldset` (the form wraps them in `SettingsFormLock`); independent actions
   * (contacts, screening agency, consent preview) stay outside it.
   */
  formLocked: boolean;
  /** `insurance_contact:*` — the contacts table and its actions. */
  contacts: {
    canRead: boolean;
    canCreate: boolean;
    canUpdate: boolean;
    canDelete: boolean;
  };
  /**
   * Insurance is not Off (in the form, live) and the company has no contact getting
   * new-hire notices. The backend saves anyway with a warning on `insurance.level`;
   * until a contact exists notices can't go out and the Insurance step stays open on
   * every case. The insurance section shows its warning callout on this.
   */
  needsHireContact: boolean;
  /**
   * The non-blocking `warnings` of the settings as loaded / last saved, split into
   * per-field messages (`useFieldWarning`) and the page callout's list.
   */
  warnings: SettingsWarnings;
  /** A Save is in flight — sections may lock their controls. */
  isSaving: boolean;
  /**
   * A change saved outside the form (orientation topics) created settings version
   * `version`: the form moves its `base_version` onto it when it is the next one after
   * the base (`adoptedBaseVersion`), so its own Save doesn't 409 — dirty edits stay.
   */
  adoptSavedVersion: (version: number | null | undefined) => void;
};

const HiringSettingsPageContext = createContext<HiringSettingsPageContextValue | null>(null);

export const HiringSettingsPageProvider = ({
  value,
  children,
}: {
  value: HiringSettingsPageContextValue;
  children: ReactNode;
}) => (
  <HiringSettingsPageContext.Provider value={value}>{children}</HiringSettingsPageContext.Provider>
);

/**
 * The saved settings' warning for one field — `undefined` once the field is edited
 * (the message described the saved value, not the one on screen).
 */
export const useFieldWarning = (
  name: FieldPath<HiringPipelineSettingsFormValues>,
): string | undefined => {
  const { warnings } = useHiringSettingsPage();
  const { getFieldState, formState } = useFormContext<HiringPipelineSettingsFormValues>();
  const message = warnings.byField[name];
  if (!message || getFieldState(name, formState).isDirty) return undefined;
  return message;
};

export const useHiringSettingsPage = (): HiringSettingsPageContextValue => {
  const value = useContext(HiringSettingsPageContext);
  if (!value) {
    throw new Error("useHiringSettingsPage must be used inside HiringPipelineSettingsForm.");
  }
  return value;
};
