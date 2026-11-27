/**
 * Notes TanStack Query key factory — public contract of the notes API slice.
 *
 * Conventions:
 * - first segment is the feature name ("notes"), second — scope
 *   (scopeKey or "none"), then sub-key.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

import type { NoteOwnerType } from "./types";

const base = createQueryKeys("notes");

export const notesKeys = {
  ...base,
  infinite: (scopeKey: QueryScope, ownerType: NoteOwnerType, ownerUuid: string, limit: number) =>
    base.sub(scopeKey, "infinite", ownerType, ownerUuid, limit),
};
