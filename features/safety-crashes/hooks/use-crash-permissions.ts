"use client";

import { PERMISSIONS, useCan, useHasRole } from "@/shared/rbac";

/**
 * Who may do what on Safety › Crashes (BAC-565, handoff 43):
 * - `canRead` / `canUpdate`: `crash:read` / `crash:update` — the list, the page and the
 *   register; Report a crash, Edit and Upload.
 * - `canRecordTests`: the ticket answer, the test records, a correction, the second
 *   driver's duty — `drug_test:order`, or the designated employer representative's role
 *   (`der`). Others get 403 "Only the designated employer representative or someone who
 *   orders drug tests can record this."
 */
export const useCrashPermissions = () => {
  const canRead = useCan(PERMISSIONS.CRASH_READ);
  const canUpdate = useCan(PERMISSIONS.CRASH_UPDATE);
  const canOrderTests = useCan(PERMISSIONS.DRUG_TEST_ORDER);
  const isDer = useHasRole("der");
  return { canRead, canUpdate, canRecordTests: canOrderTests || isDer };
};
