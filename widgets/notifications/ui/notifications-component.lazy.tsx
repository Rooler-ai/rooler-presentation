"use client";

import dynamic from "next/dynamic";

import { ReportingBoundary } from "@/shared/ui/error-boundary";

const NotificationsChunk = dynamic(
  () => import("./notifications-component").then((mod) => mod.default),
  { ssr: false },
);

/**
 * Lazy `NotificationsComponent` — keeps `@novu/react` out of the eagerly
 * loaded topbar chunk; the Novu bundle downloads only in the browser. The
 * loading fallback is null because the wrapped component itself renders null
 * until `/auth/me` resolves — showing a bell here would flash it in and out.
 *
 * The boundary's fallback is null for the same reason (F111 / F065): a Novu
 * crash or a chunk that fails to load is reported as `notifications` and the
 * bell simply disappears — a "Couldn't load" strip in the topbar would be
 * worse than no bell.
 */
export function NotificationsComponent() {
  return (
    <ReportingBoundary name="notifications" fallback={null}>
      <NotificationsChunk />
    </ReportingBoundary>
  );
}
