"use client";

import type { ReactNode } from "react";

import { MvrEntryForm, type MvrSaved } from "@/features/safety-mvr-entry";

/** Manual — the whole MVR form on one scrolling card, typed from the paper. */
export function ManualEntryForm({
  switcher,
  onCancel,
  onSaved,
}: {
  switcher: ReactNode;
  onCancel: () => void;
  onSaved: (saved: MvrSaved) => void;
}) {
  return <MvrEntryForm switcher={switcher} onSaved={onSaved} onCancel={onCancel} />;
}
