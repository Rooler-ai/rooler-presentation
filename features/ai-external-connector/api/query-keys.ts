import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

/**
 * The ChatGPT / Claude connector (`/ai/external/*`). Organization-level on the
 * backend (no company header), keyed on the scope like every other read.
 */
const base = createQueryKeys("ai", "external");

export const externalConnectorKeys = {
  ...base,
  settings: (scopeKey: QueryScope) => base.sub(scopeKey, "settings"),
  status: (scopeKey: QueryScope) => base.sub(scopeKey, "status"),
  calls: (scopeKey: QueryScope) => base.sub(scopeKey, "calls"),
  /** One Activity list (filters / sort / search) — under `calls`, so invalidating that reaches it. */
  callsList: <TParams>(scopeKey: QueryScope, params: TParams) =>
    base.sub(scopeKey, "calls", "list", params),
};
