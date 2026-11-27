"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { useRememberedValue } from "@/shared/hooks";
import { usePreferenceScope } from "@/entities/user";

import {
  DEFAULT_STATUS_ORDER,
  isDefaultStatusOrder,
  normalizeStatusOrder,
  parseStoredStatusOrder,
  statusOrderStorageKey,
} from "../model/status-order";

export interface LiveBoardStatusOrder {
  /** Statuses in the order the board should list them. */
  order: readonly string[];
  isDefault: boolean;
  setOrder: (next: readonly string[]) => void;
  reset: () => void;
}

/**
 * The user's "Status order" for the board — the row order while no column
 * sort is active, and the Status column's own sort. Lives in the browser
 * under the user + company scope (`usePreferenceScope`): dispatchers share
 * workstations, and a company switch must not carry one board's order over.
 * Default until the scope is known; writes are skipped meanwhile.
 */
export const useLiveBoardStatusOrder = (): LiveBoardStatusOrder => {
  const scope = usePreferenceScope();
  const storageKey = scope ? statusOrderStorageKey(scope) : null;
  const { read, write } = useRememberedValue(storageKey);
  const [order, setOrderState] = useState<readonly string[]>(DEFAULT_STATUS_ORDER);

  // Storage is read on the client once the scope resolves (and again after a
  // user/company switch) — the SSR pass renders the default.
  useEffect(() => {
    setOrderState(storageKey ? parseStoredStatusOrder(read()) : DEFAULT_STATUS_ORDER);
  }, [storageKey, read]);

  const setOrder = useCallback(
    (next: readonly string[]) => {
      const normalized = normalizeStatusOrder(next);
      setOrderState(normalized);
      // The default is "nothing stored", so a reset really clears the key.
      write(isDefaultStatusOrder(normalized) ? null : JSON.stringify(normalized));
    },
    [write],
  );

  const reset = useCallback(() => setOrder(DEFAULT_STATUS_ORDER), [setOrder]);

  return useMemo(
    () => ({ order, isDefault: isDefaultStatusOrder(order), setOrder, reset }),
    [order, setOrder, reset],
  );
};
