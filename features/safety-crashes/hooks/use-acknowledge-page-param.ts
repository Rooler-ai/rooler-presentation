"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { httpStatusOf } from "@/shared/lib";
import { showApiErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";

import { ACKNOWLEDGE_PAGE_PARAM, hrefWithoutParam } from "../lib/search-params";
import { useAcknowledgeCrashPageMutation } from "./use-crash-mutations";

/** `done` = acknowledged; `not_yours` = the 404 a page meant for someone else gets. */
export type AcknowledgeState = "idle" | "pending" | "done" | "not_yours" | "failed";

export const NOT_YOURS_NOTICE =
  "This page went to someone else, so there was nothing for you to acknowledge.";

/**
 * The DER page deep link (`?acknowledge_page={page_uuid}`, handoff 03 "DER
 * paging"): acknowledge once on load. A 404 means the page isn't the caller's —
 * a quiet notice (`notice`), not a toast.
 *
 * On the crash page it then drops the param so a reload or a shared URL doesn't
 * fire it again. `inline` is the acknowledge-only view (a member without
 * `inspection:read`, backend answer 3): the param stays — dropping it would hand
 * the route back to the crash page's guard — and the confirmation is the view
 * itself, not a toast.
 */
export function useAcknowledgePageParam(
  crashUuid: string,
  { inline = false }: { inline?: boolean } = {},
): { state: AcknowledgeState; notice: string | null; retry: (() => void) | null } {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pageUuid = searchParams.get(ACKNOWLEDGE_PAGE_PARAM);
  const { mutate, isPending } = useAcknowledgeCrashPageMutation(crashUuid);
  const [result, setResult] = useState<"done" | "not_yours" | "failed" | null>(null);
  // StrictMode runs effects twice in dev: one call per page uuid.
  const started = useRef<string | null>(null);

  const acknowledge = useCallback(
    (page: string) => {
      const search = searchParams.toString();
      mutate(page, {
        onSuccess: () => {
          setResult("done");
          if (!inline) showSuccessToast("You’re on it. Paging stopped for everyone on this crash.");
        },
        onError: (error) => {
          if (httpStatusOf(error) === 404) {
            setResult("not_yours");
            return;
          }
          setResult("failed");
          showApiErrorToast(error, "Couldn't acknowledge the page.");
        },
        onSettled: () => {
          if (inline) return;
          router.replace(hrefWithoutParam(pathname, search, ACKNOWLEDGE_PAGE_PARAM), {
            scroll: false,
          });
        },
      });
    },
    [inline, mutate, pathname, router, searchParams],
  );

  useEffect(() => {
    if (!pageUuid || started.current === pageUuid) return;
    started.current = pageUuid;
    acknowledge(pageUuid);
  }, [pageUuid, acknowledge]);

  const state: AcknowledgeState = isPending ? "pending" : (result ?? "idle");
  return {
    state,
    notice: state === "not_yours" ? NOT_YOURS_NOTICE : null,
    retry: pageUuid && state === "failed" ? () => acknowledge(pageUuid) : null,
  };
}
