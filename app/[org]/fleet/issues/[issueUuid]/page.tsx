"use client";

import { useParams, useSearchParams } from "next/navigation";

import { IssueDetailPageView } from "@/features/fleet-issues";
import { sanitizeFromParam } from "@/shared/lib";
import { useScopedHref } from "@/shared/tenancy";
import { EntityDetailPanels } from "@/widgets/entity-detail-panels";

/**
 * Fleet task detail page — the full page that replaced the board's detail
 * modal, on the same route contract as the truck / trailer / driver pages.
 *
 * The page has no tabs — the task, its map, the repair-shop hunt and the record
 * rail are one screen. Nothing cross-feature is composed here yet either:
 * `issues` is not a registered notes / files / tags owner_type. The moment the
 * backend registers it, those slots belong at THIS layer (a feature may not
 * import another feature), not inside the view.
 *
 * `EntityDetailPanels` stays mounted so entity references inside the page —
 * the truck, driver or work order the task points at — open as drawers over it.
 */
export default function IssueDetailPage() {
  const { issueUuid } = useParams<{ issueUuid: string }>();
  const searchParams = useSearchParams();
  const scopedHref = useScopedHref();

  // Opened from the issues board (or elsewhere) → the back arrow returns to
  // that exact URL, filters included; same `?from=` contract as the truck,
  // trailer and driver detail routes. Only same-origin paths are honoured — a
  // protocol-less `//host` would otherwise navigate off-site.
  const from = sanitizeFromParam(searchParams.get("from"));

  return (
    <>
      <EntityDetailPanels />
      <IssueDetailPageView issueUuid={issueUuid} backHref={from ?? scopedHref("/fleet/issues")} />
    </>
  );
}
