"use client";

import { useParams, useSearchParams } from "next/navigation";

import {
  ACKNOWLEDGE_PAGE_PARAM,
  CrashAcknowledgeView,
  CrashDetailPage,
} from "@/features/safety-crashes";
import { RecordTaskBoard } from "@/features/task-board";
import { SafetyRecordPage } from "@/entities/safety";
import { EntityDocumentTiles } from "@/widgets/entity-documents";
import { PERMISSIONS, RequirePermissions, usePermissions } from "@/shared/rbac";

/**
 * The crash page, `inspection:read`, with its Crash file pill (a link to the
 * crash file page `…/file`, the one file page — FRONTEND-321), Tasks tab (the
 * task board's cards linked to the crash) and Documents tab (the file
 * manager's crash folders as tiles, BAC-497) — slots: a feature may not
 * import another. The DER page link (`?acknowledge_page=`)
 * also reaches a paged member without it: they get the acknowledge-only view,
 * which never loads the crash (backend answer 3).
 */
export default function SafetyCrashRoute() {
  const params = useParams<{ crashUuid: string }>();
  const searchParams = useSearchParams();
  const permissions = usePermissions();
  const acknowledging = Boolean(searchParams.get(ACKNOWLEDGE_PAGE_PARAM));

  // Wait for the permission set before choosing: the crash page acknowledges
  // on mount too, and must not fire (and load the crash) for the wrong member.
  if (acknowledging && permissions === undefined) return null;
  const acknowledgeOnly = acknowledging && !permissions?.includes(PERMISSIONS.CRASH_READ);

  return (
    <SafetyRecordPage>
      {acknowledgeOnly ? (
        <CrashAcknowledgeView crashUuid={params.crashUuid} />
      ) : (
        <RequirePermissions permissions={[PERMISSIONS.CRASH_READ]}>
          <CrashDetailPage
            crashUuid={params.crashUuid}
            fileHref={`/safety/crashes/${params.crashUuid}/file`}
            tasksSlot={(companyUuid) => (
              <RecordTaskBoard
                ownerType="carrier_crashes"
                ownerUuid={params.crashUuid}
                companyUuid={companyUuid}
              />
            )}
            documentsSlot={(deleteBlockedReason) => (
              <EntityDocumentTiles
                ownerType="carrier_crashes"
                ownerUuid={params.crashUuid}
                showUploader
                deleteBlockedReason={deleteBlockedReason}
              />
            )}
          />
        </RequirePermissions>
      )}
    </SafetyRecordPage>
  );
}
