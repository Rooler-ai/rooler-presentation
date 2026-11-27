"use client";

import { createContext, useContext, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

const SettingsFormLockContext = createContext(false);

/**
 * Locks every `FormFieldset` below it — wrap a settings form once with
 * `locked={!canEdit || isSaving}` instead of passing `disabled` to each fieldset.
 */
export const SettingsFormLock = ({
  locked,
  children,
}: {
  locked: boolean;
  children: ReactNode;
}) => (
  <SettingsFormLockContext.Provider value={locked}>{children}</SettingsFormLockContext.Provider>
);

/** The nearest `SettingsFormLock`'s state (`false` outside one). */
export const useSettingsFormLocked = () => useContext(SettingsFormLockContext);

export type FormFieldsetProps = {
  /** Read-only override; defaults to the nearest `SettingsFormLock` (`false` outside one). */
  disabled?: boolean;
  /** Replaces/extends the default `flex flex-col divide-y divide-line` (rows divided by hairlines). */
  className?: string;
  children?: ReactNode;
};

/**
 * Wraps the controls that belong to the page form (the saved settings): a native
 * `<fieldset>` disabled while the form is locked (no update permission, or a Save in
 * flight), so inputs, Radix switches and buttons inside go read-only by themselves.
 * Actions with their own permission stay OUTSIDE it.
 */
export const FormFieldset = ({ disabled, className, children }: FormFieldsetProps) => {
  const locked = useSettingsFormLocked();
  return (
    <fieldset
      disabled={disabled ?? locked}
      className={cn("flex min-w-0 flex-col divide-y divide-line", className)}
    >
      {children}
    </fieldset>
  );
};
