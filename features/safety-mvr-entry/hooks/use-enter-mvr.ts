"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { MvrEntry } from "@/shared/api/generated/models";
import { safetyTicketsEnterMvrConvictions } from "@/shared/api/generated/safety-tickets/safety-tickets";
import { logger } from "@/shared/lib";

import { isMvrStaleQueryKey } from "../model/mvr-entry";

/**
 * `POST /safety/citations/from-mvr` (`citation:manage`). On success every
 * ticket / notice / disqualification / Safety cache is marked stale by the
 * loose key match in `isMvrStaleQueryKey` (the owning slices can't be
 * imported from here; the driver's license kind sits under the Safety root
 * too); the active ones refetch.
 */
export function useEnterMvrMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["safety", "citations", "from-mvr"],
    mutationFn: (body: MvrEntry) => safetyTicketsEnterMvrConvictions(body),
    onSuccess: () => {
      void queryClient
        .invalidateQueries({ predicate: (query) => isMvrStaleQueryKey(query.queryKey) })
        .catch(logger.captureException);
    },
  });
}
