import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";
import type {
  SopLibraryDiffVersionsParams,
  SopLibraryListSopsParams,
} from "@/shared/api/generated/models";

const ROOT = "sop" as const;
const base = createQueryKeys(ROOT);

/**
 * The SOP library's TanStack keys (`GET /core/sops/**`), scope first. Every
 * read of one SOP — its versions, one version, a diff, a draft — sits under
 * `detail(scopeKey, uuid)`, so invalidating the detail refreshes all of them;
 * `all(scopeKey)` reaches the library lists too. `root()` is the cross-scope
 * prefix for invalidation only, never a query key.
 */
export const sopKeys = {
  ...base,
  root: () => [ROOT] as const,
  versions: (scopeKey: QueryScope, sopUuid: string) =>
    [...base.detail(scopeKey, sopUuid), "versions"] as const,
  version: (scopeKey: QueryScope, sopUuid: string, versionUuid: string) =>
    [...base.detail(scopeKey, sopUuid), "versions", versionUuid] as const,
  diff: (scopeKey: QueryScope, sopUuid: string, params: SopLibraryDiffVersionsParams) =>
    [...base.detail(scopeKey, sopUuid), "diff", params] as const,
  /**
   * The SOP read in a language other than its own (`GET /core/sops/{uuid}?language=`) —
   * under the detail, so every invalidation of the SOP reaches it.
   */
  inLanguage: (scopeKey: QueryScope, sopUuid: string, language: string) =>
    [...base.detail(scopeKey, sopUuid), "language", language] as const,
  /** The draft in one language — the editor's read (`GET …/draft?language=`). */
  draft: (scopeKey: QueryScope, sopUuid: string, language: string) =>
    [...base.detail(scopeKey, sopUuid), "draft", language] as const,
  /**
   * The SOP's recurring duties (`GET …/duties`) — under the detail, so every
   * invalidation of the SOP reaches them.
   */
  duties: (scopeKey: QueryScope, sopUuid: string) =>
    [...base.detail(scopeKey, sopUuid), "duties"] as const,
  /**
   * The live values an SOP can show (`GET /core/sop-tokens`): each one's value
   * in every selected company, so the key carries the scope.
   */
  tokens: (scopeKey: QueryScope) => base.sub(scopeKey, "tokens"),
  /** Typed `list` for the library request. */
  library: (scopeKey: QueryScope, params: SopLibraryListSopsParams) => base.list(scopeKey, params),
};
