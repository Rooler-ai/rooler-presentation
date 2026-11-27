"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRememberedValue } from "@/shared/hooks/use-remembered-value";
import { rulesFromFiltersParam, rulesToFiltersParam } from "../model/serialize";
import type { FilterRule } from "../model/types";
import { noteUrlWrite, queryForWrite } from "@/shared/lib/url-write";

/**
 * Flips after the first table mounts — i.e. once React is past hydration and
 * a render may safely consult browser-only state. Module scope on purpose:
 * any consumer marks the app as hydrated for all of them.
 */
let hydrated = false;

export interface UseUrlFilterRulesOptions {
  /**
   * Opt into "sticky" filters: the last set the user applied here is
   * remembered, and restored when they land on the page with no filters in
   * the address (navigating in from another page unmounts the table, so the
   * URL — and with it the filters — is gone). A link that DOES carry filters
   * always wins, and clearing the filters forgets them.
   *
   * Pass a stable identity for "this table, this user, this company" —
   * compose it with `usePreferenceScope` (`entities/user`); `null` disables
   * remembering (e.g. while the scope is still loading).
   */
  rememberAs?: string | null;
}

/**
 * Источник правды для активных фильтров — query-string. Это даёт
 * шарящиеся-ссылкой фильтры, переживающие перезагрузку и навигацию назад/вперёд.
 *
 * В URL пишется строковая (не коэрцированная) форма фильтров под ключом
 * `paramKey`, так что значение в адресе совпадает с тем, что увидит бэкенд,
 * и не «дёргается» после догрузки `query-config`.
 */
export function useUrlFilterRules(paramKey = "filters", options: UseUrlFilterRulesOptions = {}) {
  const { rememberAs = null } = options;
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const raw = searchParams.get(paramKey);

  const remembered = useRememberedValue(
    rememberAs ? `table-filters:${paramKey}:${rememberAs}` : null,
  );

  /* Remembered filters are picked up DURING the first render, not in an
     effect: the table fires its request on mount, and restoring a tick later
     meant one unfiltered round-trip whose rows flashed on screen before the
     filtered ones replaced them. `restored` stands in for the address until
     the effect below writes it there.
     Only past hydration, though — the server cannot read the browser's
     storage, so a filtered first render there would mismatch its HTML. On a
     cold load the effect below does the restoring instead, where the flash
     costs nothing because the table has no rows to flash yet. */
  const [restored, setRestored] = useState<string | null>(() =>
    hydrated && rememberAs && !searchParams.get(paramKey) ? remembered.read() : null,
  );
  useEffect(() => {
    hydrated = true;
  }, []);
  const effectiveRaw = raw ?? restored;
  const rules = useMemo(() => rulesFromFiltersParam(effectiveRaw), [effectiveRaw]);

  const writeUrl = useCallback(
    (serialized: string | null) => {
      const params = new URLSearchParams(queryForWrite(pathname, searchParams.toString()));
      if (serialized) params.set(paramKey, serialized);
      else params.delete(paramKey);
      const qs = params.toString();
      const href = qs ? `${pathname}?${qs}` : pathname;
      noteUrlWrite(href);
      router.replace(href, { scroll: false });
    },
    [searchParams, router, pathname, paramKey],
  );

  /** Set once the restore decision is final — it must never run twice, or
   *  clearing the filters would resurrect them on the next render. */
  const settledRef = useRef(false);
  const rawRef = useRef(raw);
  rawRef.current = raw;

  const setRules = useCallback(
    (next: FilterRule[]) => {
      // Без `config` → строковая форма, URL остаётся стабильным.
      const serialized = rulesToFiltersParam(next);
      settledRef.current = true;
      setRestored(null);
      // Only an explicit change is remembered — never the restore below, and
      // never someone else's shared link, which would overwrite the user's own
      // last view just by being opened.
      remembered.write(serialized || null);
      writeUrl(serialized || null);
    },
    [remembered, writeUrl],
  );

  useEffect(() => {
    if (settledRef.current) return;
    if (restored) {
      // Picked up during the first render — put it in the address too, so the
      // page is shareable and a reload keeps it.
      settledRef.current = true;
      if (!rawRef.current) writeUrl(restored);
      return;
    }
    // `rememberAs` is null until the user and company are known (a cold load
    // resolves them a tick or two in), so the first-render read may have had
    // nothing to work with — retry once the scope arrives.
    if (!rememberAs) return;
    settledRef.current = true;
    if (rawRef.current) return;
    const stored = remembered.read();
    if (!stored) return;
    setRestored(stored);
    writeUrl(stored);
  }, [rememberAs, remembered, restored, writeUrl]);

  // Once the address carries the filters, the local stand-in is redundant.
  useEffect(() => {
    if (raw && restored) setRestored(null);
  }, [raw, restored]);

  return { rules, setRules };
}
