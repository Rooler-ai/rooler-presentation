"use client";

import { Suspense } from "react";

import { PtiOccurrencesBoard } from "@/features/fleet-pti";

export default function PtiInspectionsPage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Suspense fallback={<div>Loading…</div>}>
        {/* Figma 2255:180877 sizes the grid to its rows, not to the viewport.
            App-relative path: the board appends `/<uuid>` and scopes its links itself. */}
        <PtiOccurrencesBoard autoHeight basePath="/fleet/pti/inspections" />
      </Suspense>
    </div>
  );
}
