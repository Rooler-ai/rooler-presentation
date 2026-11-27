import { useMemo } from "react";
import { useQueries, type UseQueryResult } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { integrationsKeys } from "../api/query-keys";
import { getSettingOptions } from "../api/setting-options";
import {
  distinctOptionsPaths,
  parseSettingOptions,
  resolveOptionsPath,
  type SettingOption,
} from "../lib/setting-options";
import type { SettingField } from "../lib/settings-schema";

export interface SettingOptionsList {
  options: SettingOption[];
  /** The first read is on its way — there is no list to show yet. */
  isLoading: boolean;
  /**
   * The read failed and no earlier list is held: the row falls back to a text
   * box — and stays one while the read is tried again, until a list arrives.
   */
  isError: boolean;
  /** Why it failed, for the card's notice; `null` while it is being tried again. */
  error: unknown;
}

const NO_LIST: SettingOptionsList = { options: [], isLoading: false, isError: false, error: null };

const toList = (result: UseQueryResult<SettingOption[]>): SettingOptionsList => {
  // A failed re-read keeps the list it had — only a read that failed with
  // nothing held is a failure here. And it stays one while it is tried again:
  // TanStack puts such a read back to `pending` and clears its error for the
  // retry, and a card that swapped its text boxes and its notice for loading
  // dropdowns, then swapped back a second later, would jump twice for nothing.
  const failed = result.data === undefined && (result.isError || result.errorUpdatedAt > 0);
  return {
    options: result.data ?? [],
    isLoading: result.isPending && !failed,
    isError: failed,
    error: result.error,
  };
};

/**
 * The lists behind the form's `options_path` rows — each distinct path read
 * once when the form opens, not when a dropdown does: a setting that already
 * holds "57" has to read "Contract Labor" straight away.
 *
 * They are live calls to the provider (a second or two), so nothing re-reads
 * them behind the user's back: no refetch on reconnect, no retries, never stale
 * while the form is open. A form opened again reads them again (an account
 * added in QuickBooks since), showing the previous list meanwhile; `refresh` is
 * the same re-read on demand.
 */
export const useSettingOptions = (connectionUuid: string, fields: SettingField[]) => {
  const scopeKey = useScopeKey();
  const paths = useMemo(() => distinctOptionsPaths(fields), [fields]);

  const results = useQueries({
    queries: paths.map((path) => ({
      queryKey: integrationsKeys.settingOptions(scopeKey, connectionUuid, path),
      // No abort signal on purpose: taking it makes TanStack cancel the read
      // when its last observer goes, and the remount right behind it (React's
      // dev double-mount, a tab switch) would ask the provider a second time
      // for a list the first call is still fetching.
      queryFn: () =>
        getSettingOptions(resolveOptionsPath(path, connectionUuid)).then(parseSettingOptions),
      staleTime: Infinity,
      refetchOnMount: "always" as const,
      refetchOnReconnect: false,
      // A provider that does not answer is slow about it (the backend waits out
      // its own timeout), and the default two retries would triple that wait
      // before the row falls back to a text box. One try; "Try again" is the retry.
      retry: false,
    })),
  });

  /** The queries behind `rows` — one per distinct path among them. */
  const queriesOf = (rows: SettingField[]) => {
    const wanted = new Set(distinctOptionsPaths(rows));
    return results.filter((_result, index) => wanted.has(paths[index] ?? ""));
  };

  return {
    listFor: (field: SettingField): SettingOptionsList => {
      const result = field.optionsPath ? results[paths.indexOf(field.optionsPath)] : undefined;
      return result ? toList(result) : NO_LIST;
    },
    isRefreshing: (rows: SettingField[]) => queriesOf(rows).some((result) => result.isFetching),
    /**
     * Re-reads the lists of `rows`. Resolves with the first failure, or `null`
     * when every list came back — `refetch` itself never rejects, and a list
     * that was held stays on screen, so the caller is the one to say it failed.
     */
    refresh: async (rows: SettingField[]): Promise<unknown> => {
      const outcomes = await Promise.all(queriesOf(rows).map((result) => result.refetch()));
      return outcomes.find((outcome) => outcome.isError)?.error ?? null;
    },
  };
};
