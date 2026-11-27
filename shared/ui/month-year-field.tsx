"use client";

import { useEffect, useState } from "react";

import { cn } from "@/shared/lib/cn";
import { Input } from "@/shared/ui/components/input";

/** Two-digit years are read as 20xx — the same convention embossed on plastic. */
const CENTURY = 2000;

/**
 * `2026-07-01` → `07/26` (anything unparseable → empty). Exported so read-only
 * views render the same `MM/YY` the field types.
 */
export const isoToMonthYear = (value: string | null | undefined): string => {
  const match = value?.match(/^(\d{4})-(\d{2})/);
  if (!match) return "";
  return `${match[2]}/${match[1]!.slice(2)}`;
};

const isoToText = isoToMonthYear;

/** `07/26` → `2026-07-01`; incomplete or out-of-range input → empty. */
const textToIso = (text: string): string => {
  const digits = text.replace(/\D/g, "");
  if (digits.length !== 4) return "";
  const month = Number(digits.slice(0, 2));
  if (month < 1 || month > 12) return "";
  return `${CENTURY + Number(digits.slice(2))}-${digits.slice(0, 2)}-01`;
};

/**
 * Digits → `MM/YY`, auto-padding a month that can only be `0X` (`5` → `05/`)
 * and clamping an impossible one (`19` → `12`), so the field never sits on a
 * value it would silently drop.
 */
const formatText = (raw: string): string => {
  let digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`;
  if (digits.length >= 2 && Number(digits.slice(0, 2)) > 12) digits = `12${digits.slice(2)}`;
  if (digits.length >= 2 && Number(digits.slice(0, 2)) === 0) digits = `01${digits.slice(2)}`;
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
};

export interface MonthYearFieldProps {
  /** ISO `yyyy-mm-dd` (the day is always the 1st); empty string = unset. */
  value: string;
  /** Fires with a normalised ISO date, or `""` while the input is incomplete. */
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Month/year entry the way a card is read — you type `10/22`, no day to pick.
 * The value stays an ISO date (`2022-10-01`) so it drops straight into a date
 * API. For a full day-level date use `DateField`.
 */
export function MonthYearField({
  value,
  onChange,
  id,
  placeholder = "MM/YY",
  disabled,
  className,
}: MonthYearFieldProps) {
  const [text, setText] = useState(() => isoToText(value));

  // Follow the value when it changes from outside (form reset, edit mode). A
  // half-typed `10/` maps to no ISO value, so it must not be wiped mid-typing.
  useEffect(() => {
    if (textToIso(text) === value) return;
    setText(isoToText(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `text` is the local draft
  }, [value]);

  return (
    <Input
      id={id}
      inputMode="numeric"
      autoComplete="off"
      maxLength={5}
      placeholder={placeholder}
      disabled={disabled}
      className={cn("tabular-nums", className)}
      value={text}
      onChange={(event) => {
        const next = formatText(event.target.value);
        setText(next);
        onChange(textToIso(next));
      }}
    />
  );
}
