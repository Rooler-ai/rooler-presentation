import type { LiveBoardListResponse } from "@/features/live-board/model/types";
import type { EmailAttribute } from "@/entities/email";
import { readEmailAttributes, setEmailAttributes } from "@/entities/email";

/**
 * Merges email attributes embedded in live-board rows into the cached attribute list.
 * Call from useSyncEmailAttributesFromLiveBoard — not from queryFn.
 */
export const applyLiveBoardEmailAttributesToStore = (response: LiveBoardListResponse): void => {
  const snapshot = readEmailAttributes();
  const existingAttributes = snapshot.attributes;
  const existingAttributesMap = new Map(existingAttributes.map((attr) => [attr.uuid, attr]));

  const newEmailAttributes: EmailAttribute[] = [];

  for (const entry of response.drivers) {
    const attrs = entry.load?.email_attributes;
    if (!attrs || !Array.isArray(attrs)) continue;

    for (const attr of attrs) {
      const existingAttr = existingAttributesMap.get(attr.uuid);

      const transformedAttr: EmailAttribute = {
        uuid: attr.uuid,
        nylas_thread_id: attr.nylas_thread_id,
        subject: attr.subject,
        custom_subject: attr.custom_subject || "",
        display_subject: attr.display_subject,
        snippet: attr.snippet,
        workflow_status: existingAttr?.workflow_status || attr.workflow_status,
        created_at: attr.created_at,
        updated_at: attr.updated_at,
        grant: {
          uuid: attr.user_grant?.uuid ?? "",
          grant_id: attr.user_grant?.grant_id ?? "",
          authenticated_email: attr.user_grant?.authenticated_email ?? "",
          provider: attr.user_grant?.provider ?? "",
        },
        is_unread: attr.needs_attention || false,
        unread_count: 0,
        load: attr.load
          ? {
              uuid: attr.load.uuid,
              load_number: attr.load.load_number,
            }
          : null,
      };

      newEmailAttributes.push(transformedAttr);
      existingAttributesMap.delete(attr.uuid);
    }
  }

  const remainingAttributes = Array.from(existingAttributesMap.values());
  const mergedAttributes = [...newEmailAttributes, ...remainingAttributes];

  if (mergedAttributes.length === 0) return;

  // Steady state: this runs on EVERY board realtime patch, and the merge
  // usually reproduces exactly what the snapshot already holds — but the
  // fresh `timestamp` below would make the write a new snapshot object every
  // time, re-rendering every attributes subscriber (a third full board
  // render per WS event). Skip the write when nothing material changed.
  // TanStack's structural sharing keeps unchanged ATTRIBUTE identities, so
  // the JSON comparison is the only cost (~a few KB).
  if (
    mergedAttributes.length === existingAttributes.length &&
    JSON.stringify(mergedAttributes) === JSON.stringify(existingAttributes)
  ) {
    return;
  }

  setEmailAttributes({
    attributes: mergedAttributes,
    total_count: mergedAttributes.length,
    has_more_unread_threads: snapshot.hasMoreUnreadThreads,
    untracked_unread_count: snapshot.untrackedUnreadCount,
    timestamp: new Date().toISOString(),
  });
};
