"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";
import { useScopeKey } from "@/shared/tenancy";

import { getAssetPhoto, uploadAssetFiles } from "../api/asset-files";
import { ASSET_FILES_OWNER_TYPE } from "../model/asset-files";

/*
 * The files feature's key shape (`["files", scope, "owner", type, uuid]`),
 * rebuilt here rather than imported — a feature may not import a feature. The
 * photo read sits UNDER that owner key, so an upload or a delete on the
 * Documents tab's tiles (the files feature's mutations) refreshes the picture,
 * and an upload from here refreshes the tiles.
 */
const filesKeys = createQueryKeys("files");

export const assetFilesKey = (scopeKey: QueryScope, assetUuid: string) =>
  filesKeys.sub(scopeKey, "owner", ASSET_FILES_OWNER_TYPE, assetUuid);

/** The asset's picture (the first image in its Photos folder), null when it has none. */
export function useAssetPhotoQuery(assetUuid: string, options: { enabled?: boolean } = {}) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: [...assetFilesKey(scopeKey, assetUuid), "photo"],
    queryFn: () => getAssetPhoto(assetUuid),
    enabled: Boolean(scopeKey) && Boolean(assetUuid) && options.enabled !== false,
    // The link is signed and short-lived: don't hold on to it for long.
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Add files to an asset (pictures → Photos, the rest → Receipts). The asset
 * comes with the call, so the Add dialog can hand files to the piece it has
 * just created. Errors are the caller's to show.
 */
export function useUploadAssetFilesMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ assetUuid, files }: { assetUuid: string; files: File[] }) =>
      uploadAssetFiles(assetUuid, files),
    onSuccess: (_done, { assetUuid }) =>
      void queryClient.invalidateQueries({ queryKey: assetFilesKey(scopeKey, assetUuid) }),
  });
}
