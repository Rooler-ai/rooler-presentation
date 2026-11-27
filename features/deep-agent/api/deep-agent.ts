/**
 * Deep agent — thin wrappers over the orval-generated `/deep-ai/*` client.
 * See docs/guides/deep-agent-api.md for the full contract.
 *
 * Every wrapper takes the generated client's `options` last: the hooks pass the
 * chat's scope header there (`useDeepAgentScope().requestOptions`), because for
 * `/ai/*` the `X-Company-IDs` header is the chat's filter — the pill's pick, not
 * necessarily the page's `?company=` the interceptor would send. A header set
 * here is left alone by the interceptor.
 *
 * `deepAgentApi.uploadAttachment` wraps `POST /api/v1/ai/attachments`, NOT a
 * `/deep-ai/*` route — it's the generic upload-for-uuid endpoint shared with
 * the old `/ai/*` chat agent ("Upload files for the assistant and get back
 * uuids to put in `file_uuids`"), the one the doc's §"Attachments" section
 * refers to as "the existing file-upload flow". `features/files`'s
 * owner-scoped upload (ownerType/ownerUuid/folderUuid) is the wrong tool
 * here — that one's for entity Documents tabs, not ephemeral chat attachments.
 */
import { aiAttentionListAttention } from "@/shared/api/generated/ai-attention/ai-attention";
import {
  aiVoiceApproveVoiceAction,
  aiVoiceGetPendingVoiceAction,
  aiVoiceListInAppVoices,
  aiVoiceRejectVoiceAction,
  aiVoiceStartVoiceSession,
} from "@/shared/api/generated/ai-voice/ai-voice";
import type { VapiVoiceSessionRead, VoiceSessionRead } from "@/shared/api/generated/models";
import { aiAttachmentsUploadAiAttachments } from "@/shared/api/generated/ai-attachments/ai-attachments";
import {
  aiAssistantCancelRun,
  aiAssistantConversationsQueryConfig,
  aiAssistantCreateConversation,
  aiAssistantDeleteConversation,
  aiAssistantDeleteMessage,
  aiAssistantEditMessage,
  aiAssistantGetConversation,
  aiAssistantGetPendings,
  aiAssistantGetRun,
  aiAssistantListActiveRuns,
  aiAssistantListConversations,
  aiAssistantListMessageHistory,
  aiAssistantListMessages,
  aiAssistantListModels,
  aiAssistantListSiblings,
  aiAssistantRegenerateMessage,
  aiAssistantReleasePending,
  aiAssistantResumePending,
  aiAssistantSelectBranch,
  aiAssistantSendMessage,
  aiAssistantStartMessage,
  aiAssistantUpdateConversation,
} from "@/shared/api/generated/ai-assistant/ai-assistant";
import type {
  DeepAgentModelsRead,
  DeepEditMessageRequest,
  DeepSendMessageRequest,
  DeepStartMessageRequest,
  DeepResumeRequest,
  DeepAgentListConversationsParams,
  DeepAgentListMessageHistoryParams,
  DeepConversationCreate,
  DeepConversationUpdate,
  DeepAttachmentTarget,
  DeepAllowScope,
  DeepVoiceListProvider,
} from "../model/types";

/** The generated client's per-request `options` — `{ headers }` with the chat's scope. */
export type DeepAgentRequestOptions = NonNullable<
  Parameters<typeof aiAssistantListConversations>[1]
>;

export const deepAgentApi = {
  /** Backend's OpenAPI schema for this route is untyped (`{}`) — cast to the documented shape. */
  listModels: (options?: DeepAgentRequestOptions) =>
    aiAssistantListModels(options) as Promise<DeepAgentModelsRead>,

  listConversations: (
    params: DeepAgentListConversationsParams = {},
    options?: DeepAgentRequestOptions,
  ) => aiAssistantListConversations(params, options),
  conversationsQueryConfig: () => aiAssistantConversationsQueryConfig(),
  createConversation: (data: DeepConversationCreate = {}, options?: DeepAgentRequestOptions) =>
    aiAssistantCreateConversation(data, options),
  getConversation: (conversationUuid: string, options?: DeepAgentRequestOptions) =>
    aiAssistantGetConversation(conversationUuid, options),
  updateConversation: (
    conversationUuid: string,
    data: DeepConversationUpdate,
    options?: DeepAgentRequestOptions,
  ) => aiAssistantUpdateConversation(conversationUuid, data, options),
  deleteConversation: (conversationUuid: string, options?: DeepAgentRequestOptions) =>
    aiAssistantDeleteConversation(conversationUuid, options),

  deleteMessage: (
    conversationUuid: string,
    messageUuid: string,
    options?: DeepAgentRequestOptions,
  ) => aiAssistantDeleteMessage(conversationUuid, messageUuid, options),
  /** Flat querykit list across every branch — admin/search only, never the thread view (use `listMessageHistory`). */
  listMessages: (conversationUuid: string, options?: DeepAgentRequestOptions) =>
    aiAssistantListMessages(conversationUuid, undefined, options),
  /** Branch-aware, cursor-paginated, oldest-first — this is what renders the chat thread. */
  listMessageHistory: (
    conversationUuid: string,
    params: DeepAgentListMessageHistoryParams = {},
    options?: DeepAgentRequestOptions,
  ) => aiAssistantListMessageHistory(conversationUuid, params, options),
  listSiblings: (
    conversationUuid: string,
    messageUuid: string,
    options?: DeepAgentRequestOptions,
  ) => aiAssistantListSiblings(conversationUuid, messageUuid, options),
  selectBranch: (
    conversationUuid: string,
    messageUuid: string,
    options?: DeepAgentRequestOptions,
  ) => aiAssistantSelectBranch(conversationUuid, messageUuid, options),

  /** The front door — omit `conversation_uuid` in `data` to start a new thread. */
  startMessage: (data: DeepStartMessageRequest, options?: DeepAgentRequestOptions) =>
    aiAssistantStartMessage(data, options),
  /** Thin alias into an existing thread — same body shape minus `conversation_uuid`/`model`. */
  sendMessage: (
    conversationUuid: string,
    data: DeepSendMessageRequest,
    options?: DeepAgentRequestOptions,
  ) => aiAssistantSendMessage(conversationUuid, data, options),
  regenerateMessage: (
    conversationUuid: string,
    messageUuid: string,
    options?: DeepAgentRequestOptions,
  ) => aiAssistantRegenerateMessage(conversationUuid, messageUuid, options),
  editMessage: (
    conversationUuid: string,
    messageUuid: string,
    data: DeepEditMessageRequest,
    options?: DeepAgentRequestOptions,
  ) => aiAssistantEditMessage(conversationUuid, messageUuid, data, options),

  listActiveRuns: (conversationUuid: string, options?: DeepAgentRequestOptions) =>
    aiAssistantListActiveRuns(conversationUuid, options),
  getRun: (conversationUuid: string, runUuid: string, options?: DeepAgentRequestOptions) =>
    aiAssistantGetRun(conversationUuid, runUuid, options),
  cancelRun: (conversationUuid: string, runUuid: string, options?: DeepAgentRequestOptions) =>
    aiAssistantCancelRun(conversationUuid, runUuid, options),

  getPendings: (conversationUuid: string, options?: DeepAgentRequestOptions) =>
    aiAssistantGetPendings(conversationUuid, options),
  resumePending: (
    conversationUuid: string,
    pendingUuid: string,
    data: DeepResumeRequest,
    options?: DeepAgentRequestOptions,
  ) => aiAssistantResumePending(conversationUuid, pendingUuid, data, options),
  releasePending: (
    conversationUuid: string,
    pendingUuid: string,
    options?: DeepAgentRequestOptions,
  ) => aiAssistantReleasePending(conversationUuid, pendingUuid, options),

  /**
   * The files belong to the open thread (`conversation_uuid`); for the first message
   * of a new thread they are the person's, in the chat's scope (the header) — no
   * company is named (backend e1bffee6: `company_uuid` is an optional lock, not sent).
   */
  uploadAttachment: (
    files: File[],
    target: DeepAttachmentTarget = {},
    options?: DeepAgentRequestOptions,
  ) => aiAttachmentsUploadAiAttachments({ files, ...target }, options),

  /** The "Needs attention" feed of the new-thread screen (BAC-451): `meta.total` is the badge. */
  listAttention: (limit?: number, options?: DeepAgentRequestOptions) =>
    aiAttentionListAttention({ limit }, options),

  /**
   * A live voice call with the same agent (`POST /ai/voice/sessions?provider=`). LiveKit:
   * a room to join (`url` + `token`), the agent already dispatched into it. Vapi: a
   * one-call client token and the assistant to pass untouched to `vapi.start`. Every
   * spoken turn is transcribed into `conversation_uuid` — the one passed, or a new one.
   * The answer names its `provider`; a warm (room-only) answer is never asked for here.
   */
  startVoiceSession: async (
    conversationUuid: string | null,
    provider: "livekit" | "vapi",
    options?: DeepAgentRequestOptions,
  ): Promise<VoiceSessionRead | VapiVoiceSessionRead> => {
    const session = await aiVoiceStartVoiceSession(
      conversationUuid ? { conversation_uuid: conversationUuid } : {},
      { provider },
      options,
    );
    if ("assistant" in session) return { ...session, provider: "vapi" };
    if ("agent" in session) return { ...session, provider: "livekit" };
    throw new Error(`Expected a ${provider} voice session, got a room-only one`);
  },

  /**
   * A change the voice agent proposed and waits on (null when none) — for a tab that
   * missed the `ai.voice.action.pending` event. Separate from the chat's `pending`.
   */
  getPendingVoiceAction: () => aiVoiceGetPendingVoiceAction(),
  /**
   * Confirm. The change runs on the agent's next turn — the caller nudges the call
   * (`add-message`) right after so that turn happens now.
   */
  approveVoiceAction: (actionId: string, allow?: DeepAllowScope) =>
    aiVoiceApproveVoiceAction(actionId, allow ? { allow } : undefined),
  /** Cancel — nothing runs; the agent says so on its next turn. */
  rejectVoiceAction: (actionId: string) => aiVoiceRejectVoiceAction(actionId),

  /**
   * The approved voices a person can pick for the agent (saved as `ai_voice` in user
   * settings), for one call path: `vapi` (24), `livekit` (16 — Cartesia + Deepgram, which
   * Vapi plays too), `gpt-live` (5, saved as `ai_live_voice`). Each `preview_url` is a
   * signed link good for an hour — read the list again rather than keep it.
   */
  listVoices: (provider: DeepVoiceListProvider, limit = 40) =>
    aiVoiceListInAppVoices({ provider, limit }),
};
