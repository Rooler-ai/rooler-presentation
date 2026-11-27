"use client";

import { useCallback } from "react";
import { useParams, useSearchParams } from "next/navigation";

import { LoadRoutingPage } from "@/features/loads";
import { sanitizeFromParam } from "@/shared/lib";
import { useScopedRouter } from "@/shared/ui";

/**
 * The load's Routing page (Figma 1023:55759) — opened from the load page's ⋮
 * "Routing", see docs/tasks/load-routing.md. Back (and a successful save)
 * returns to `?from=`, else to the load itself.
 */
export default function LoadRoutingRoute() {
  const router = useScopedRouter();
  const { loadId } = useParams<{ loadId: string }>();
  const searchParams = useSearchParams();

  const from = sanitizeFromParam(searchParams.get("from"));

  const goBack = useCallback(() => {
    router.push(from ?? `/loads/${loadId}`);
  }, [from, loadId, router]);

  return <LoadRoutingPage loadId={loadId} onBack={goBack} />;
}
