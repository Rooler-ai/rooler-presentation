"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback } from "react";

import { useScopedRouter } from "@/shared/ui";

/** The search param that holds the open coaching on Safety › Coaching (`?assignment=<uuid>`). */
export const COACHING_ASSIGNMENT_PARAM = "assignment";

/**
 * The coaching dialog's URL state: `?assignment=<uuid>`, every other param
 * (the queue's filters and sort) kept. A compliance item's "Open the
 * coaching" deep-links here. Opening and closing replace the entry and keep
 * the scroll, like the safety event dialog.
 */
export function useCoachingAssignmentParam(): {
  assignmentUuid: string | null;
  openAssignment: (uuid: string) => void;
  closeAssignment: () => void;
} {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const assignmentUuid = searchParams.get(COACHING_ASSIGNMENT_PARAM);

  const replaceWith = useCallback(
    (uuid: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (uuid) params.set(COACHING_ASSIGNMENT_PARAM, uuid);
      else params.delete(COACHING_ASSIGNMENT_PARAM);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams],
  );

  const openAssignment = useCallback((uuid: string) => replaceWith(uuid), [replaceWith]);
  const closeAssignment = useCallback(() => replaceWith(null), [replaceWith]);

  return { assignmentUuid, openAssignment, closeAssignment };
}
