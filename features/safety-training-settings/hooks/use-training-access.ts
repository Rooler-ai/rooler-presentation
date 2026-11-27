"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";

/**
 * Reads need `training:manage` or `safety_event:read`; every write needs
 * `training:manage` (safety handoff 15 "Settings").
 */
export function useTrainingSettingsAccess() {
  const canManage = useCan(PERMISSIONS.TRAINING_MANAGE);
  const canReadEvents = useCan(PERMISSIONS.SAFETY_EVENT_READ);
  return { canRead: canManage || canReadEvents, canManage };
}
