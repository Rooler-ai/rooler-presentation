/**
 * Autonomous agents — scheduled runs (triggers) and the inbox they report to.
 * Public API; import from `@/features/ai-autonomy` only. Contract: docs/guides/ai-autonomy.md.
 */
export * from "./hooks";
export { useAiInboxRealtime } from "./realtime/use-ai-inbox-realtime";
export { aiAutonomyApi, aiAutonomyKeys } from "./api";
export type {
  InboxCountsRead,
  InboxItem,
  InboxKind,
  Trigger,
  TriggerCreateBody,
  TriggerRun,
  TriggerStatus,
  TriggerUpdateBody,
} from "./model";
