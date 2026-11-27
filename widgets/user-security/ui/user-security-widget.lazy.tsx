"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { LazyBoundary } from "@/shared/ui/error-boundary";

const UserSecurityWidgetChunk = dynamic(
  () => import("./user-security-widget").then((mod) => mod.UserSecurityWidget),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col gap-3" aria-busy>
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    ),
  },
);

/**
 * Lazy `UserSecurityWidget` — keeps `@workos-inc/widgets` and
 * `@radix-ui/themes` out of eagerly-loaded chunks; the WorkOS bundle downloads
 * only when the security page actually renders. The loading fallback repeats
 * the widget's own auth-loading skeleton so layout does not shift. A chunk that
 * fails to load (deploy skew) is reported and marked inside the section (F065).
 */
export function UserSecurityWidget(props: ComponentProps<typeof UserSecurityWidgetChunk>) {
  return (
    <LazyBoundary name="user-security-widget">
      <UserSecurityWidgetChunk {...props} />
    </LazyBoundary>
  );
}
