import type { ReactNode } from "react";

import { DetailTabColumns } from "@/shared/ui/activity-feed";

/**
 * A tab's two-column body (Figma 2778:42276 / 5391:97928) — the shared
 * `DetailTabColumns` with the 4px band over it that this page's frame lacks.
 */
export function TabColumns({ rail, children }: { rail: ReactNode; children: ReactNode }) {
  return (
    <DetailTabColumns rail={rail} className="pt-1">
      {children}
    </DetailTabColumns>
  );
}
