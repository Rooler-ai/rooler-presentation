"use client";

import { Suspense } from "react";

import { ClaimsBoard } from "@/features/claims";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";
import { EntityDetailPanels } from "@/widgets/entity-detail-panels";

/**
 * Safety › Claims (Figma 5820:99979): the 54px title header with its rule
 * (Claim stages live in Administration) over the board's white panels, 4px
 * apart on the secondary background — all edge to edge (the tenant shell's
 * padding is cancelled here). Open / Closed / All is the toolbar's Status select, not a
 * tab strip; the sidebar carries the Safety navigation.
 */
function ClaimsPageBody() {
  return (
    <SectionPage>
      <EntityDetailPanels />
      <SectionPageHeader title="Claims" />
      <ClaimsBoard />
    </SectionPage>
  );
}

/** Suspense: the board's URL state and the row openers read `useSearchParams`. */
export default function ClaimsPage() {
  return (
    <Suspense fallback={null}>
      <ClaimsPageBody />
    </Suspense>
  );
}
