import { esignKeys } from "@/entities/esign";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * The documents (`/esign/forms`) sit under the `templates` root, in a
 * `"forms"` sub, so `esignKeys.all(cid)` and the realtime refetch reach them.
 */
export const esignFormKeys = {
  all: (scopeKey: QueryScope) => esignKeys.sub(scopeKey, "templates", "forms"),
  detail: (scopeKey: QueryScope, formUuid: string) =>
    esignKeys.sub(scopeKey, "templates", "forms", "detail", formUuid),
  pdf: (scopeKey: QueryScope, formUuid: string) =>
    esignKeys.sub(scopeKey, "templates", "forms", "pdf", formUuid),
  fields: (scopeKey: QueryScope) => esignKeys.sub(scopeKey, "templates", "forms", "fields"),
  preview: (scopeKey: QueryScope, body: { name: string; content_html: string } | null) =>
    esignKeys.sub(scopeKey, "templates", "forms", "preview", body),
};
