/**
 * Scheduled agent runs and the inbox — thin wrappers over the generated `ai-autonomy`
 * client. A `review` item is approved through the chat's own resume endpoint
 * (`features/deep-agent`), not here.
 */
import {
  aiAutonomyCreateTrigger,
  aiAutonomyDeleteTrigger,
  aiAutonomyGetTrigger,
  aiAutonomyInboxCounts,
  aiAutonomyListInbox,
  aiAutonomyListTriggerRuns,
  aiAutonomyListTriggers,
  aiAutonomyMarkDone,
  aiAutonomyMarkIgnored,
  aiAutonomyMarkRead,
  aiAutonomyPauseTrigger,
  aiAutonomyRenewTrigger,
  aiAutonomyResumeTrigger,
  aiAutonomyRunTriggerNow,
  aiAutonomyUpdateTrigger,
} from "@/shared/api/generated/ai-autonomy/ai-autonomy";
import type {
  InboxListParams,
  TriggerCreateBody,
  TriggersListParams,
  TriggerUpdateBody,
} from "../model/types";

export const aiAutonomyApi = {
  /** Your own triggers; `all: true` = the company's (`ai_agent:manage`). */
  listTriggers: (params: TriggersListParams = {}) => aiAutonomyListTriggers(params),
  getTrigger: (uuid: string) => aiAutonomyGetTrigger(uuid),
  createTrigger: (data: TriggerCreateBody) => aiAutonomyCreateTrigger(data),
  /** Owner only; `agent_uuid: null` = the Rooler assistant. */
  updateTrigger: (uuid: string, data: TriggerUpdateBody) => aiAutonomyUpdateTrigger(uuid, data),
  deleteTrigger: (uuid: string) => aiAutonomyDeleteTrigger(uuid),
  pauseTrigger: (uuid: string) => aiAutonomyPauseTrigger(uuid),
  /** `409` when expired — renew instead. */
  resumeTrigger: (uuid: string) => aiAutonomyResumeTrigger(uuid),
  /** Another 30 days; clears the failure count. */
  renewTrigger: (uuid: string) => aiAutonomyRenewTrigger(uuid),
  /** Runs within a minute; `409` when paused / blocked / expired. */
  runTriggerNow: (uuid: string) => aiAutonomyRunTriggerNow(uuid),
  listTriggerRuns: (uuid: string, limit = 20) => aiAutonomyListTriggerRuns(uuid, { limit }),

  listInbox: (params: InboxListParams = {}) => aiAutonomyListInbox(params),
  /** `{unread, review, question}` — the badge; `review` / `question` = still open. */
  inboxCounts: () => aiAutonomyInboxCounts(),
  markRead: (uuid: string) => aiAutonomyMarkRead(uuid),
  markDone: (uuid: string) => aiAutonomyMarkDone(uuid),
  ignore: (uuid: string) => aiAutonomyMarkIgnored(uuid),
};
