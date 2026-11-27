/**
 * Thin wrappers over the generated SOP library client (`/api/v1/core/sops`).
 * No UI, no toasts. The editor's draft / lock / publish calls are added by
 * the editor slice next to these when it needs them.
 */
import type {
  RetireBody,
  SopCreate,
  SopLibraryDiffVersionsParams,
  SopLibraryGetSopParams,
  SopLibraryListSopsParams,
  SopUpdate,
} from "@/shared/api/generated/models";
import {
  sopLibraryCreateSop,
  sopLibraryDiffVersions,
  sopLibraryGetSop,
  sopLibraryGetVersion,
  sopLibraryListSops,
  sopLibraryListVersions,
  sopLibraryRetireSop,
  sopLibraryReviewSop,
  sopLibrarySopsQueryConfig,
  sopLibraryUpdateSop,
} from "@/shared/api/generated/sop-library/sop-library";

export const sopApi = {
  /** The library page (`Page[SopRead]`, querykit filters / sort / search). */
  list: (params: SopLibraryListSopsParams) => sopLibraryListSops(params),
  /** The list's filters, sorts and search (`/core/sops/query-config`). */
  queryConfig: () => sopLibrarySopsQueryConfig(),
  /** One SOP with `current_html`, `current_version`, `upcoming_version`, `drafts`. */
  get: (sopUuid: string, params?: SopLibraryGetSopParams) => sopLibraryGetSop(sopUuid, params),
  create: (body: SopCreate) => sopLibraryCreateSop(body),
  /** Title, category, cadence, who edits; `department_uuid` with `sop:publish` only; later the audience. */
  update: (sopUuid: string, body: SopUpdate) => sopLibraryUpdateSop(sopUuid, body),
  /** "No changes needed": records the review, no new version. */
  review: (sopUuid: string) => sopLibraryReviewSop(sopUuid),
  retire: (sopUuid: string, body: RetireBody) => sopLibraryRetireSop(sopUuid, body),
  /** Version history, newest first. */
  versions: (sopUuid: string) => sopLibraryListVersions(sopUuid),
  version: (sopUuid: string, versionUuid: string) => sopLibraryGetVersion(sopUuid, versionUuid),
  /** Block by block; `to` defaults to the current version, `from_` to the one before it. */
  diff: (sopUuid: string, params: SopLibraryDiffVersionsParams) =>
    sopLibraryDiffVersions(sopUuid, params),
};
