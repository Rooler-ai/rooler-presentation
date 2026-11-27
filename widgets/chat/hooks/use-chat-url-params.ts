"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function useChatUrlParams() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const updateUrlParams = React.useCallback(
    (updates: Record<string, string | null>, method: "push" | "replace" = "push") => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        if (value === null) {
          params.delete(key);
          return;
        }
        params.set(key, value);
      });

      const target = `${pathname}?${params.toString()}`;
      if (method === "replace") {
        router.replace(target, { scroll: false });
        return;
      }
      router.push(target, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  return { pathname, searchParams, updateUrlParams };
}
