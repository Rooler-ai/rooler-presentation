"use client";

import { usePermissions } from "@/shared/rbac";

import { canReadCoverages } from "./coverage-access";

/** Whether this member may read the coverages — the tab, the pickers and the unit cards' link. */
export function useCanReadCoverages(): boolean {
  return canReadCoverages(usePermissions());
}
