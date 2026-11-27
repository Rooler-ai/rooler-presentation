"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback } from "react";

import { useScopedRouter } from "@/shared/ui";

import { PAY_DECISION_PARAM } from "../lib/pay-decision-format";

/**
 * The pay decision dialog's URL state: `?decision=<uuid>`, every other param
 * kept. Opening and closing replace the entry and keep the scroll, so the queue
 * stays where it was and Back leaves the page rather than stepping through
 * decisions.
 */
export function usePayDecisionDialog(): {
  decisionUuid: string | null;
  openDecision: (uuid: string) => void;
  closeDecision: () => void;
} {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const decisionUuid = searchParams.get(PAY_DECISION_PARAM);

  const replaceWith = useCallback(
    (uuid: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (uuid) params.set(PAY_DECISION_PARAM, uuid);
      else params.delete(PAY_DECISION_PARAM);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams],
  );

  const openDecision = useCallback((uuid: string) => replaceWith(uuid), [replaceWith]);
  const closeDecision = useCallback(() => replaceWith(null), [replaceWith]);

  return { decisionUuid, openDecision, closeDecision };
}
