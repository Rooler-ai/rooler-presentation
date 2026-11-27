/**
 * Deep agent feature — public API.
 * Import from `@/features/deep-agent` only; avoid deep imports.
 * See docs/guides/deep-agent-api.md for the backend contract.
 */
export {
  useCreateDeepConversationMutation,
  useUpdateDeepConversationMutation,
  useDeleteDeepConversationMutation,
  useDeepConversationsQuery,
  useDeepConversationQuery,
  useDeepMessagesHistoryQuery,
  useStartDeepMessageMutation,
  useSendDeepMessageMutation,
  useEditDeepMessageMutation,
  useRegenerateDeepMessageMutation,
  useSelectDeepBranchMutation,
  useDeleteDeepMessageMutation,
  useDeepSiblingsQuery,
  useDeepModelsQuery,
  useDeepAttentionQuery,
  useDeepActiveRunsQuery,
  useCancelDeepRunMutation,
  useDeepPendingQuery,
  useResumeDeepPendingMutation,
  useReleaseDeepPendingMutation,
  useUploadAiAttachmentMutation,
  useStartDeepVoiceSessionMutation,
  useDeepVoicesQuery,
  useApproveDeepVoiceActionMutation,
  useRejectDeepVoiceActionMutation,
} from "./hooks";
export {
  DeepAgentRunsProvider,
  useDeepConversationRuns,
  useRestoreConversationRuns,
} from "./realtime";
export { deepAgentApi, deepAgentKeys, type DeepAgentRequestOptions } from "./api";
export {
  DeepAgentScopeProvider,
  useDeepAgentScope,
  type DeepAgentScope,
} from "./model/deep-agent-scope";
export {
  RENDER_UI_TOOL_NAME,
  parseRenderUiArtifact,
  extractRenderUiArtifacts,
  toAllowOptions,
} from "./lib";
export type {
  DeepAgentModelsRead,
  DeepAgentRunArtifact,
  DeepAgentRunBuffer,
  DeepAgentRunStatus,
  DeepAgentRunToolCall,
  DeepAgentTodo,
  DeepAttachmentRead,
  DeepAttentionItem,
  DeepAttentionSeverity,
  DeepConversationRead,
  DeepMessageRead,
  DeepMessageRole,
  DeepPendingActionRead,
  DeepRunRead,
  DeepAllowOptions,
  DeepAllowScope,
  DeepAutoApprovedAction,
  DeepVoiceActionRead,
  DeepVoiceOption,
  DeepVoiceSessionRead,
  DeepVoiceProvider,
  DeepVoiceListProvider,
  DeepAnswerDetail,
  ResumeAcceptedResponse,
  RunAcceptedResponse,
} from "./model";
