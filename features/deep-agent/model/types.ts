/**
 * Deep agent domain types — re-exports of the generated DTOs, plus the
 * transient view-model shapes for an in-flight run.
 *
 * Backend note: `RunAcceptedResponse`/`ResumeAcceptedResponse`/etc. briefly
 * collided with same-named schemas in the old `/ai/*` chat agent's module
 * (and `EditMessageRequest` with `app/telegram/schemas/messaging.py`) —
 * FastAPI's OpenAPI generator disambiguates same-name classes by full module
 * path, so both sides temporarily got mangled names
 * (`AppAiDeepSchemasMessageRunAcceptedResponse`, etc.). Backend has since
 * renamed the deep-agent schemas to their `Deep`-prefixed short names
 * directly (matching every other deep-agent schema's convention), so orval
 * now emits clean names on its own — but the two `RunAcceptedResponse`
 * shapes are still genuinely different types, not just duplicate names: the
 * old chat agent's `RunAcceptedResponse.message_uuid` is required, while
 * `DeepRunAcceptedResponse.message_uuid` is nullable (`regenerate`'s 202
 * body has none yet). The aliases below keep call sites decoupled from the
 * generated name either way.
 */
import type {
  AIAttachmentRead,
  AttentionFeed,
  AppAiSchemasAttentionAttentionItem,
  AttentionKind,
  AttentionSeverity,
  BodyAiAttachmentsUploadAiAttachments,
  AIConversationCreate,
  AIConversationRead,
  AIConversationUpdate,
  AIMessageRead,
  AIRunRead,
  AiAssistantListConversationsParams,
  AiAssistantListMessageHistoryParams,
  AppAiSchemasMessageEditMessageRequest,
  CursorPageAIMessageRead,
  PendingActionRead,
  ResumeAcceptedResponse as GeneratedResumeAcceptedResponse,
  ResumeRequest,
  RunAcceptedResponse as GeneratedRunAcceptedResponse,
  SendMessageRequest,
  StartMessageRequest,
  InAppVoiceOption,
  VapiVoiceSessionRead,
  VoiceActionRead,
  VoiceSessionRead,
} from "@/shared/api/generated/models";

/*
 * 2026-08-28: the backend folded the deep agent into the `ai-assistant` tag
 * (`/api/v1/deep/*` → `/api/v1/ai/*`) and renamed every `Deep*` schema to
 * `AI*` / its plain name. The feature keeps its own `Deep*` vocabulary —
 * aliased here, at the one seam that touches `generated/` — so nothing above
 * this module had to be renamed.
 */
export type DeepAttachmentRead = AIAttachmentRead;
/** One row of the "Needs attention" feed (BAC-451). */
/*
 * 2026-10-22: `AttentionItem` now also names a schema in
 * `app/safety/inspections/schemas/records.py`, so FastAPI emits both under
 * their module paths. Alias the AI one here; the rest of the feature is unchanged.
 */
export type DeepAttentionItem = AppAiSchemasAttentionAttentionItem;
export type DeepAttentionFeed = AttentionFeed;
export type DeepAttentionKind = AttentionKind;
export type DeepAttentionSeverity = AttentionSeverity;
export type DeepConversationRead = AIConversationRead;
export type DeepConversationCreate = AIConversationCreate;
export type DeepConversationUpdate = AIConversationUpdate;
export type DeepMessageRead = AIMessageRead;
export type DeepPendingActionRead = PendingActionRead;
export type DeepRunRead = AIRunRead;
export type DeepEditMessageRequest = AppAiSchemasMessageEditMessageRequest;
export type DeepSendMessageRequest = SendMessageRequest;
export type DeepStartMessageRequest = StartMessageRequest;
/**
 * Whose files an upload is: the open thread's (`conversation_uuid`), or — for a
 * new thread — the person's in the chat's scope; no company is named
 * (`company_uuid` is an optional lock the web app does not send).
 */
export type DeepAttachmentTarget = Pick<BodyAiAttachmentsUploadAiAttachments, "conversation_uuid">;
export type DeepResumeRequest = ResumeRequest;
export type DeepAgentListConversationsParams = AiAssistantListConversationsParams;
export type DeepAgentListMessageHistoryParams = AiAssistantListMessageHistoryParams;
export type CursorPageDeepMessageRead = CursorPageAIMessageRead;
/** `POST /ai/voice/sessions?provider=` — a live voice call with the agent, on either SDK. */
export type DeepVoiceSessionRead = VoiceSessionRead | VapiVoiceSessionRead;
export type DeepVoiceProvider = "livekit" | "vapi";
/** The voice catalogue's paths — `gpt-live` is GPT-Live's own five voices. */
export type DeepVoiceListProvider = DeepVoiceProvider | "gpt-live";
/** How much the voice assistant says (`ai_answer_detail`; null = balanced). */
export type DeepAnswerDetail = "brief" | "balanced" | "full";
/** A change the voice agent proposed, waiting for Confirm / Cancel (`/ai/voice/actions/*`). */
export type DeepVoiceActionRead = VoiceActionRead;
/** One voice the agent can speak with (`GET /ai/voice/voices`). */
export type DeepVoiceOption = InAppVoiceOption;

/**
 * A standing approval for a tool, given with Approve: `always` (until revoked in
 * Settings) or `session` (this conversation). Which ones a tool may get is the
 * pending action's `allow_options[tool]`; tools that leave the company, move money
 * or delete are `session` only, and the backend caps an `always` it gets for one.
 */
export type DeepAllowScope = "always" | "session";
/** `allow_options` — tool name → the standing approvals it may get. Empty: neither. */
export type DeepAllowOptions = Record<string, DeepAllowScope[]>;

export type RunAcceptedResponse = GeneratedRunAcceptedResponse;
export type ResumeAcceptedResponse = GeneratedResumeAcceptedResponse;

export type DeepMessageRole = "user" | "assistant" | "tool";

/**
 * `GET /deep-ai/models` response — hand-written because the backend's OpenAPI
 * schema for this route is untyped (`{}`), so orval emits `unknown`; shape
 * per docs/guides/deep-agent-api.md §5. `allowed` empty → hide the model
 * picker entirely, every conversation just runs on `default`.
 */
export interface DeepAgentModelsRead {
  default: string;
  allowed: string[];
}

export interface DeepAgentRunToolCall {
  toolCallId: string;
  tool: string;
  args?: Record<string, unknown>;
  result?: unknown;
  status: "called" | "result";
  /**
   * How much of the reply's text had arrived when the call was made — lets the UI show
   * text and calls in the order the backend sent them.
   */
  contentOffset?: number;
}

/** One line of the agent's task list. */
export interface DeepAgentTodo {
  content: string;
  /** `pending` · `in_progress` · `completed` (anything else reads as pending). */
  status: string;
}

/** `ai.action.auto_approved`'s `data`. `toolCallId` matches the run's tool call; null on voice. */
export interface DeepAutoApprovedAction {
  tool: string;
  summary: string;
  toolCallId?: string | null;
}

export interface DeepAgentRunArtifact {
  title?: string | null;
  code: string;
  language?: string | null;
  sourceTool?: string | null;
}

export type DeepAgentRunStatus =
  | "streaming"
  | "completed"
  | "error"
  | "cancelled"
  | "pending"
  /** A `seq` gap was detected — don't trust `content`, wait for the terminal-event history refetch. */
  | "degraded";

/**
 * Local accumulator for ONE in-flight run — token deltas, tool calls,
 * artifacts. Deliberately kept OUT of TanStack cache (ADR 0003 covers
 * persisted server state; this is transient, per-run, local-only) — see
 * `realtime/use-deep-agent-realtime.ts`.
 */
export interface DeepAgentRunBuffer {
  runUuid: string;
  conversationUuid: string;
  model?: string;
  content: string;
  /** Reasoning models' thinking text (`ai.reasoning`) — debug-only, never the reply. */
  reasoning: string;
  toolCalls: DeepAgentRunToolCall[];
  artifacts: DeepAgentRunArtifact[];
  status: DeepAgentRunStatus;
  /** Last `seq` applied — detects a gap/reorder after a reconnect. */
  lastSeq: number;
  error?: string;
  /**
   * Set from `ai.run.completed`'s `data.message_uuid` — lets the UI drop this
   * buffer once the persisted message with this uuid shows up in the
   * `history` refetch (rather than rendering both forever).
   */
  messageUuid?: string;
  /**
   * Set from `ai.action.pending`'s `{pending_uuid, actions}` when
   * `status === "pending"`. `DeepPendingActionRead` (the REST list) has no
   * `run_uuid` field to cross-reference by, so the HITL approval UI reads
   * straight off the buffer that received the event instead of the list.
   */
  pendingUuid?: string;
  pendingActions?: unknown;
  /** The paused action's `allow_options` — which "Always allow" / "Allow for this session" to offer. */
  pendingAllowOptions?: DeepAllowOptions;
  /**
   * Gated calls the backend ran without asking (`ai.action.auto_approved` — the person
   * allowed the tool earlier); each shows as a small "Ran automatically" line.
   */
  autoApproved?: DeepAutoApprovedAction[];
  /** The task list the agent keeps for multi-step work (`ai.todos`, replaced each time). */
  todos?: DeepAgentTodo[];
  /**
   * Rebuilt from `GET .../runs` + `.../pending` after a reload rather than seen
   * from its first event — see `useRestoreConversationRuns`.
   */
  restored?: boolean;
  /**
   * Restored while it was already writing: the text before the reload is gone,
   * so this buffer shows only what the agent is doing and takes the reply whole
   * from `ai.run.completed` / the history instead of from a half-missing stream.
   */
  joinedMidStream?: boolean;
}
