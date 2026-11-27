/** Query-key factory for Voice Assistants CRUD (company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("voice-assistants");

export const voiceAssistantsKeys = {
  ...base,
  /** Param-less list key — emits the same array as `lists(scopeKey)`. */
  list: (scopeKey: QueryScope) => base.lists(scopeKey),
  /** `GET /assistants/{uuid}/settings` — the detail's tuning sibling. */
  settings: (scopeKey: QueryScope, uuid: string) =>
    [...base.detail(scopeKey, uuid), "settings"] as const,
};
