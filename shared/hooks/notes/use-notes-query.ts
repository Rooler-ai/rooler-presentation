import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKeyOptional } from "@/shared/tenancy";
import type { NoteRead as Note } from "@/shared/api/generated/models";
import type { NoteOwnerType } from "@/shared/lib/notes/types";

import { notesFeatureApi } from "@/shared/lib/notes/api";
import { notesKeys } from "@/shared/lib/notes/query-keys";

export interface UseNotesQueryParams {
  ownerUuid: string;
  ownerType: NoteOwnerType;
  limit?: number;
  /** Extra gate (e.g. `note:read`) — the query never fires while `false`. */
  enabled?: boolean;
}

export interface NotesData {
  notes: Note[];
  total: number;
}

export function useInfiniteNotesQuery(params: UseNotesQueryParams) {
  const scopeKey = useScopeKeyOptional();
  const limit = params.limit ?? 10;

  const query = useInfiniteQuery({
    queryKey: notesKeys.infinite(scopeKey, params.ownerType, params.ownerUuid, limit),
    queryFn: ({ pageParam }) =>
      notesFeatureApi.list({
        owner_uuid: params.ownerUuid,
        owner_type: params.ownerType,
        page: pageParam as number,
        limit,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.has_next ? lastPage.page + 1 : undefined),
    enabled: (params.enabled ?? true) && Boolean(scopeKey) && Boolean(params.ownerUuid),
  });

  const data = useMemo<NotesData | undefined>(() => {
    const pages = query.data?.pages;
    if (!pages?.length) return undefined;

    const notes = pages.flatMap((p) => p.notes);
    const last = pages[pages.length - 1]!;
    return { notes, total: last.total };
  }, [query.data]);

  return { ...query, data };
}
