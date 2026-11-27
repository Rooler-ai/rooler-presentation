"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { outsideInsuranceKeys } from "../lib/outside-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * Insurance writes (a notice sent / told / cancelled, a coverage saved, a
 * document confirmed or read, a liability answer) also change what other
 * slices show: the truck and trailer insurance cards and the compliance
 * items (`outsideInsuranceKeys`; the realtime handler refetches the same).
 */
export function useRefreshOutsideInsurance() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useCallback(
    () =>
      Promise.all(
        outsideInsuranceKeys(scopeKey).map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
    [queryClient, scopeKey],
  );
}
