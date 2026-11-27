import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

/**
 * A root under `["esign", scopeKey]` — one per `/esign/*` resource the
 * E-sign section reads (docs/guides/esign/handoff.md).
 */
export type EsignKeyRoot =
  | "status"
  | "stats"
  | "packages"
  | "documents"
  | "templates"
  | "documensoTemplates"
  | "countersigners"
  | "driverPackages";

const base = createQueryKeys("esign");

const root = (scopeKey: QueryScope, key: EsignKeyRoot) => base.sub(scopeKey, key);

/**
 * The E-sign section's query keys. Every e-sign query lives under one of these
 * roots, so `useEsignRealtime` (and a write's own invalidation of
 * `esignKeys.root(...)`) reaches it:
 *
 *   all(cid)                        → ["esign", cid]
 *   root(cid, "packages")           → ["esign", cid, "packages"]
 *   sub(cid, "packages", "x", 1)    → ["esign", cid, "packages", "x", 1]
 *   list(cid, "packages", params)   → ["esign", cid, "packages", "list", params]
 *   detail(cid, "packages", uuid)   → ["esign", cid, "packages", "detail", uuid]
 *
 * Extend per screen with `sub` (`esignKeys.sub(cid, "packages", "query-config")`),
 * never with an inline array.
 */
export const esignKeys = {
  all: base.all,
  root,
  sub: (scopeKey: QueryScope, key: EsignKeyRoot, ...parts: readonly unknown[]) =>
    [...root(scopeKey, key), ...parts] as const,
  list: <TParams>(scopeKey: QueryScope, key: EsignKeyRoot, params: TParams) =>
    [...root(scopeKey, key), "list", params] as const,
  detail: (scopeKey: QueryScope, key: EsignKeyRoot, uuid: string) =>
    [...root(scopeKey, key), "detail", uuid] as const,
  /** `GET /esign/status` — the connection strip. */
  status: (scopeKey: QueryScope) => root(scopeKey, "status"),
  /** `GET /esign/packages/stats?owner_type=` — stat cards, status pills, tab counts. */
  stats: (scopeKey: QueryScope, ownerType?: string | null) =>
    [...root(scopeKey, "stats"), ownerType ?? null] as const,
};
