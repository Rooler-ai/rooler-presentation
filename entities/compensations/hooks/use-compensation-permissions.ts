"use client";

import { useCan } from "@/shared/rbac";

import { COMPENSATION_PERMISSIONS } from "../model/permissions";
import type { CompensationSource } from "../model/types";

/** The viewer's rights on one source's compensations (`COMPENSATION_PERMISSIONS`). */
export function useCompensationPermissions(source: CompensationSource) {
  const set = COMPENSATION_PERMISSIONS[source];
  const canRead = useCan(set.read);
  const canCreate = useCan(set.create);
  const canUpdate = useCan(set.update);
  const canDelete = useCan(set.delete);
  return { canRead, canCreate, canUpdate, canDelete };
}
