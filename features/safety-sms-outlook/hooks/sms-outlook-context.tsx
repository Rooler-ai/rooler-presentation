"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useSmsOutlook } from "./use-sms-outlook";

type SmsOutlookState = ReturnType<typeof useSmsOutlook>;

const SmsOutlookContext = createContext<SmsOutlookState | null>(null);

/**
 * One outlook for the whole page: the scenario (clean inspections, power
 * units, disputes that win) is set on the overview and the month-by-month
 * view draws the same numbers, so switching tabs never resets it or shows two
 * different outlooks.
 */
export function SmsOutlookProvider({ children }: { children: ReactNode }) {
  const outlook = useSmsOutlook();
  return <SmsOutlookContext.Provider value={outlook}>{children}</SmsOutlookContext.Provider>;
}

export function useSmsOutlookContext(): SmsOutlookState {
  const value = useContext(SmsOutlookContext);
  if (!value) throw new Error("useSmsOutlookContext needs an SmsOutlookProvider above it.");
  return value;
}
