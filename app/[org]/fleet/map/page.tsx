"use client";

import { Suspense } from "react";

import { FleetMapView } from "@/features/fleet-map";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";

/** The fleet map (Figma 5172:81740) — see docs/tasks/fleet-map.md. */
export default function MapPage() {
  return (
    // Edge to edge (Trucks shell): a 55px page header over the page body, the
    // tenant shell's padding cancelled here.
    <SectionPage>
      <SectionPageHeader title="Map" />
      {/* The dispatcher filter and the open truck live in the URL (`useSearchParams`), so the body sits under Suspense. */}
      <Suspense fallback={null}>
        <FleetMapView />
      </Suspense>
    </SectionPage>
  );
}
