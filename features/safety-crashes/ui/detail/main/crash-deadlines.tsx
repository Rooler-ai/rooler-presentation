"use client";

import { useMemo } from "react";

import { SafetyDeadlinesPanel } from "@/entities/safety";
import type { CrashDetail } from "@/shared/api/generated/models";

import { crashDeadlines } from "../../../lib/crash-main";

/**
 * Deadlines (Figma 6159:96833) on the record kit's panel, beside the
 * Post-accident test: the ticket question and the tests still due, then the
 * dates that only inform (crash points drop, leaves the SMS, the register).
 */
export function CrashDeadlines({ crash }: { crash: CrashDetail }) {
  const { rows, chip } = useMemo(() => crashDeadlines(crash), [crash]);
  return <SafetyDeadlinesPanel name="safety-crash-deadlines" rows={rows} chip={chip} />;
}
