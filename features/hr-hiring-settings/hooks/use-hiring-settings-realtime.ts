"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { logger } from "@/shared/lib";
import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { hrHiringSettingsKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

const BULK_HIRING_KIND = "hiring.bulk_changed";
const SETTLE_MS = 300;

/**
 * `hiring.changed` on `hiring:company-{id}` (guide 11 "Realtime"): a settings save
 * (entity `pipeline_template`) refetches the settings; a contact change (entity
 * `insurance_contact`) refetches the contacts and the settings (the summary counts
 * them). Invalidate only — the page form resets from a refetch only while it is
 * not dirty, so a teammate's save never wipes unsaved edits (the user's Save then
 * meets the 409 banner). Mounted by the page.
 */
export function useHiringSettingsRealtime(): void {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!scopeKey) return;
    let settings = false;
    let contacts = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const flush = () => {
      timer = undefined;
      const jobs: Promise<void>[] = [];
      if (settings) {
        jobs.push(
          queryClient.invalidateQueries({ queryKey: hrHiringSettingsKeys.settingsAll(scopeKey) }),
        );
      }
      if (contacts) {
        jobs.push(
          queryClient.invalidateQueries({ queryKey: hrHiringSettingsKeys.contacts(scopeKey) }),
        );
      }
      settings = false;
      contacts = false;
      return Promise.all(jobs);
    };

    const unbind = realtimeEventBus.onHiring("hiring.changed", (_qc, _companyId, signal) => {
      const bulk = signal.kind === BULK_HIRING_KIND;
      if (bulk || signal.entity === "pipeline_template") settings = true;
      if (bulk || signal.entity === "insurance_contact") {
        contacts = true;
        settings = true;
      }
      if (!settings && !contacts) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        void flush().catch(logger.captureException);
      }, SETTLE_MS);
    });

    return () => {
      unbind();
      clearTimeout(timer);
    };
  }, [scopeKey, queryClient]);
}
