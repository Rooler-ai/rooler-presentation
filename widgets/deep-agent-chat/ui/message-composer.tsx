"use client";

/**
 * Figma 4646:88499 (Rooler AI, new dialog): a 24px-radius card with a soft
 * shadow, the paperclip and the model pill on the left, a round send button on
 * the right, and — on a new thread — starter cards under it that send their
 * prompt in one click. The same composer sits under a running thread.
 *
 * History: matches the installed PromptInput's own reference example
 * (.agents/skills/ai-elements/scripts/prompt-input.tsx): `PromptInputProvider`,
 * `PromptInputActionMenu` for attaching files/screenshots (this was missing
 * entirely before — `PromptInputAttachmentsDisplay` only rendered files
 * already added, there was no control to add one), `PromptInputButton` as
 * the model trigger's child instead of a plain `Button`. Dropped the
 * reference's web-search toggle and mock model catalog — deep-agent has
 * neither; kept everything wired to the real upload+send flow.
 *
 * `PromptInputSubmit` already has a stop button built in — `status="streaming"`
 * swaps its icon to a stop square and its `onStop` prop fires instead of
 * `onClick` (see the component itself). There used to be a SECOND,
 * hand-rolled stop strip above this whole composer, entirely separate from
 * this one and with its own onClick — two controls that looked like they'd
 * both stop generation, but only one of them actually did anything (this one
 * never had `onStop` wired, so it just changed shape). Removed the strip;
 * `onStop` here cancels every currently streaming/pending run for this
 * conversation — one button, no ambiguity about which one does the job.
 */
import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputProvider,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  usePromptInputAttachments,
  usePromptInputController,
  type PromptInputMessage,
} from "@/shared/ui/components/ai-elements/prompt-input";
import { IconArrowNarrowUp, IconMicrophone01 } from "@/shared/ui/icons";
import {
  Attachment,
  AttachmentHoverCard,
  AttachmentHoverCardContent,
  AttachmentHoverCardTrigger,
  AttachmentInfo,
  Attachments,
  AttachmentPreview,
  AttachmentRemove,
  getAttachmentLabel,
  getMediaCategory,
} from "@/shared/ui/components/ai-elements/attachments";
import { showApiErrorToast } from "@/shared/ui";
import {
  useCancelDeepRunMutation,
  useDeepConversationRuns,
  useDeepModelsQuery,
  useSendDeepMessageMutation,
  useStartDeepMessageMutation,
  useUploadAiAttachmentMutation,
} from "@/features/deep-agent";
import { fileUIPartToFile } from "../lib/file-ui-part-to-file";
import { fromFileUIPart, type PendingMessage } from "../lib/bubble-attachment";
import { LAYOUT_SPRING } from "../lib/chat-motion";
import { markJustSent } from "../lib/just-sent";
import {
  enqueueMessage,
  clearSentNowMark,
  hasSentNowMark,
  takeNextQueuedMessage,
  useQueuedMessages,
} from "../lib/queued-messages";

/** How long a "Send now" waits after the reply it stopped — see `promoteQueuedMessage`. */
const AFTER_CANCEL_DELAY_MS = 1000;
import { ChatScopePill } from "./chat-scope-pill";
import { hasModelChoice } from "../lib/model-choice";
import { ModelPicker } from "./model-picker";
import { ComposerPlusMenu } from "./composer-plus-menu";
import { useLastConnectorChoice } from "../lib/use-chat-connectors";
import { COMPOSER_ICON_BUTTON, VoiceModeButton } from "./voice-mode-button";
import { useDictation } from "../lib/use-dictation";

/**
 * Matches the installed component's own "inline" reference example
 * (.agents/skills/ai-elements/scripts/attachments-inline.tsx): a hover card
 * previews the file (image thumbnail, or just its name + media type) and
 * the remove button swaps in over the preview on hover, rather than sitting
 * beside it — same interaction as the reference, wired to `usePromptInputAttachments`
 * instead of the example's local state.
 */
function AttachmentItem({
  attachment,
  onRemove,
}: {
  attachment: ReturnType<typeof usePromptInputAttachments>["files"][number];
  onRemove: () => void;
}) {
  const mediaCategory = getMediaCategory(attachment);
  const label = getAttachmentLabel(attachment);

  return (
    <AttachmentHoverCard>
      <AttachmentHoverCardTrigger asChild>
        <Attachment data={attachment} onRemove={onRemove}>
          <div className="relative size-5 shrink-0">
            <div className="absolute inset-0 transition-opacity group-hover:opacity-0">
              <AttachmentPreview />
            </div>
            <AttachmentRemove className="absolute inset-0" />
          </div>
          <AttachmentInfo />
        </Attachment>
      </AttachmentHoverCardTrigger>
      <AttachmentHoverCardContent>
        <div className="space-y-3">
          {mediaCategory === "image" && attachment.url && (
            <div className="flex max-h-96 w-80 items-center justify-center overflow-hidden rounded-md border">
              {/* eslint-disable-next-line @next/next/no-img-element -- dynamic blob/data URL preview, not a static asset */}
              <img
                alt={label}
                className="max-h-full max-w-full object-contain"
                height={384}
                src={attachment.url}
                width={320}
              />
            </div>
          )}
          <div className="space-y-1 px-0.5">
            <h4 className="font-semibold text-sm leading-none">{label}</h4>
            {attachment.mediaType && (
              <p className="font-mono text-muted-foreground text-xs">{attachment.mediaType}</p>
            )}
          </div>
        </div>
      </AttachmentHoverCardContent>
    </AttachmentHoverCard>
  );
}

function PromptInputAttachmentsDisplay() {
  const attachments = usePromptInputAttachments();
  if (attachments.files.length === 0) return null;

  return (
    <Attachments variant="inline">
      {attachments.files.map((attachment) => (
        <AttachmentItem
          attachment={attachment}
          key={attachment.id}
          onRemove={() => attachments.remove(attachment.id)}
        />
      ))}
    </Attachments>
  );
}

import type { ChatStarter } from "../lib/chat-starters";
import { RiseIn } from "./rise-in";

type ComposerStatus = "ready" | "submitted" | "streaming";

/** The mic: dictation into the input (`useDictation`); hidden where the browser has none. */
function DictationButton() {
  const { textInput } = usePromptInputController();
  const dictation = useDictation({ value: textInput.value, onChange: textInput.setInput });
  if (!dictation.supported) return null;
  return (
    <button
      type="button"
      aria-label={dictation.listening ? "Stop dictation" : "Dictate"}
      title={dictation.listening ? "Stop dictation" : "Dictate"}
      aria-pressed={dictation.listening}
      onClick={dictation.listening ? dictation.stop : dictation.start}
      className={cn(
        COMPOSER_ICON_BUTTON,
        "w-9",
        dictation.listening &&
          "animate-pulse bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary",
      )}
    >
      <IconMicrophone01 className="size-5" />
    </button>
  );
}

/**
 * The bar's right end (as in Claude's composer): the mic, then the waveform with
 * its voice chevron while there is nothing to send — Send takes the waveform's place
 * as soon as there is text or a file, and while a reply runs (it is Stop then).
 */
function TrailingActions({
  status,
  send,
  voiceMode,
}: {
  status: ComposerStatus;
  send: React.ReactNode;
  voiceMode: React.ReactNode;
}) {
  const { textInput, attachments } = usePromptInputController();
  const empty = !textInput.value.trim() && attachments.files.length === 0;
  return (
    <div className="flex shrink-0 items-center gap-1">
      <DictationButton />
      {voiceMode && status === "ready" && empty ? voiceMode : send}
    </div>
  );
}

/** Round send button; the lighter primary while there is nothing to send, stop while a reply runs. */
function SendButton({ status, onStop }: { status: ComposerStatus; onStop: () => void }) {
  const { textInput, attachments } = usePromptInputController();
  const empty = status === "ready" && !textInput.value.trim() && attachments.files.length === 0;
  return (
    <PromptInputSubmit
      status={status}
      onStop={onStop}
      disabled={empty}
      className="size-9 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:bg-primary-disabled disabled:opacity-100"
    >
      {status === "ready" ? <IconArrowNarrowUp className="size-5" /> : undefined}
    </PromptInputSubmit>
  );
}

/** The starter chips (Figma 4661:89893): one row of four on the page, two by two in the side panel. */
function StarterChips({
  starters,
  columns,
  onPick,
}: {
  starters: ChatStarter[];
  /** 4 on the page (Figma 4661:89893), 2 in the side panel (3152:42727). */
  columns: 2 | 4;
  onPick: (prompt: string) => void;
}) {
  return (
    <div
      className={cn(
        "grid gap-1.5",
        // The panel's chips keep their size: a wider panel fits more per row instead.
        columns === 4
          ? "grid-cols-2 sm:grid-cols-4"
          : "grid-cols-[repeat(auto-fill,minmax(176px,1fr))]",
      )}
    >
      {starters.map(({ id, label, prompt }) => (
        <button
          key={id}
          type="button"
          onClick={() => onPick(prompt)}
          className="min-w-0 rounded-[14px] border border-line bg-surface px-3 py-2 text-left text-sm/5 font-medium text-label transition-colors hover:bg-surface-secondary"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** The composer's two layouts (Figma 4646:88499 / 4661:89389). */
export type ComposerLayout = "stacked" | "inline";

interface MessageComposerProps {
  /**
   * `stacked` — text on top, tools under it (new-thread screen, side panel).
   * `inline` — one row: paperclip, text, model pill, send (under a running thread).
   */
  layout?: ComposerLayout;
  /**
   * Shared-layout key. Two composers with the same key (the new-thread screen's
   * and the thread's) morph into each other when one replaces the other: the
   * card glides to its new place and size, and the paperclip, the text, the
   * model pill and send each travel to their new slot.
   */
  layoutGroup?: string;
  conversationUuid: string | null;
  /** A new thread runs as this custom agent (`agent_uuid` on its first message). */
  agentUuid?: string | null;
  /** Called with the new thread's uuid when the first message of a `null` conversation is sent. */
  onConversationStarted: (conversationUuid: string) => void;
  /**
   * A message is on its way (called before the request, with its text and
   * files) — the page shows it in the thread at once instead of after the
   * round trip, and for a new thread switches to the thread view. The thread
   * drops it once its history has the message; `null` when the send failed.
   */
  onMessagePending?: (message: PendingMessage | null) => void;
  /** The thread's first message is still being created elsewhere: show "sending", block a second send. */
  awaitingStart?: boolean;
  /** Put the cursor in the input on mount — the new-thread screen, so typing can start at once. */
  autoFocus?: boolean;
  /** Starter cards under the input — the new-thread screen passes them, a running thread does not. */
  starters?: ChatStarter[];
  starterColumns?: 2 | 4;
  /**
   * The composer's send, for a block drawn outside it — the new-thread screen's
   * "Needs attention" card sends a tapped row exactly like a starter chip (same
   * queue, same pending bubble, same new-thread switch).
   */
  ref?: React.Ref<MessageComposerHandle>;
  /** Shows the mic button: talk to the agent instead of typing. */
  onStartVoice?: () => void;
  /** The voice session is being set up — the mic button waits. */
  voiceStarting?: boolean;
  className?: string;
}

/** What a block outside the composer may do with it. */
export interface MessageComposerHandle {
  /** Send `prompt` as if typed — ignored while the person cannot chat. */
  send: (prompt: string) => void;
}

export function MessageComposer({
  layout = "stacked",
  layoutGroup,
  conversationUuid,
  onConversationStarted,
  onMessagePending,
  awaitingStart = false,
  autoFocus = false,
  agentUuid,
  starters,
  starterColumns = 4,
  ref,
  onStartVoice,
  voiceStarting = false,
  className,
}: MessageComposerProps) {
  const { activeRunBuffers, expectRun } = useDeepConversationRuns(conversationUuid);
  const [model, setModel] = React.useState<string | undefined>(undefined);
  const models = useDeepModelsQuery();
  const startMutation = useStartDeepMessageMutation();
  const sendMutation = useSendDeepMessageMutation(conversationUuid ?? "");
  const uploadMutation = useUploadAiAttachmentMutation();
  const cancelMutation = useCancelDeepRunMutation(conversationUuid ?? "");
  const canChat = useCan(PERMISSIONS.AI_CHAT);
  const { readLastChoice } = useLastConnectorChoice();
  const reduceMotion = useReducedMotion();
  const shared = (part: string) =>
    layoutGroup
      ? {
          layout: true as const,
          layoutId: `${layoutGroup}-${part}`,
          transition: reduceMotion ? { duration: 0 } : LAYOUT_SPRING,
        }
      : {};
  const inline = layout === "inline";

  const runningOrPending = activeRunBuffers.filter(
    (buffer) => buffer.status === "streaming" || buffer.status === "pending",
  );
  const isSending =
    uploadMutation.isPending || startMutation.isPending || sendMutation.isPending || awaitingStart;
  const status: ComposerStatus = isSending
    ? "submitted"
    : runningOrPending.length > 0
      ? "streaming"
      : "ready";

  const handleStop = () => {
    runningOrPending.forEach((buffer) => cancelMutation.mutate(buffer.runUuid));
  };

  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  React.useEffect(() => {
    // preventScroll: the screen is animating in; focusing must not jump it.
    if (autoFocus) textareaRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  // Written while the agent is still replying (or a send is on its way): the message
  // waits in the thread's queue instead of forking the conversation, and goes out on
  // its own once the reply is done (see `queued-messages.ts`).
  const handleSubmit = (message: PromptInputMessage) => {
    if (!canChat) return;
    const text = message.text?.trim() ?? "";
    if (!text && message.files.length === 0) return;
    if (conversationUuid && (isSending || runningOrPending.length > 0)) {
      enqueueMessage(conversationUuid, { text, files: message.files });
      return;
    }
    if (isSending) return;
    void sendNow({ text, files: message.files });
  };
  // Rebuilt every render on purpose: `handleSubmit` is too, and the handle must call the latest.
  React.useImperativeHandle(ref, () => ({
    send: (prompt: string) => handleSubmit({ text: prompt, files: [] }),
  }));

  const queued = useQueuedMessages(conversationUuid);
  const ready = status === "ready";
  React.useEffect(() => {
    if (!ready || !conversationUuid || queued.length === 0) return;
    const send = () => {
      clearSentNowMark(conversationUuid);
      const next = takeNextQueuedMessage(conversationUuid);
      if (next) void sendNow(next);
    };
    // Right after "Send now" stopped the reply, give the backend a moment first.
    if (!hasSentNowMark(conversationUuid)) {
      send();
      return;
    }
    const timer = setTimeout(send, AFTER_CANCEL_DELAY_MS);
    return () => clearTimeout(timer);
    // sendNow is re-created every render; the queue and readiness decide when to run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, conversationUuid, queued]);

  const sendNow = async (message: { text: string; files: PromptInputMessage["files"] }) => {
    const { text } = message;

    // The bubble that shows this message next plays its appearance.
    markJustSent();
    const pending: PendingMessage = {
      text: text || "",
      attachments: message.files.map(fromFileUIPart),
    };
    // Shown in the thread right away — before the files upload and the message is sent.
    onMessagePending?.(pending);

    let fileUuids: string[] | undefined;
    if (message.files.length > 0) {
      try {
        const files = await Promise.all(message.files.map(fileUIPartToFile));
        // The files belong to the open thread; a new thread's are the person's, in
        // the chat's scope (the header) — no company is named.
        const uploaded = await uploadMutation.mutateAsync({
          files,
          target: conversationUuid ? { conversation_uuid: conversationUuid } : {},
        });
        fileUuids = uploaded.files.map((f) => f.uuid);
      } catch (error) {
        onMessagePending?.(null);
        showApiErrorToast(
          error,
          "Couldn't upload attachment — try sending without it, or attach it again.",
        );
        return;
      }
    }

    try {
      if (conversationUuid) {
        const result = await sendMutation.mutateAsync({
          content: text || "",
          file_uuids: fileUuids,
        });
        expectRun(result.run_uuid, result.conversation_uuid);
      } else {
        // No `company_uuid`: the chat's scope is the header, and the thread is not
        // locked to one company (backend e1bffee6).
        const result = await startMutation.mutateAsync({
          content: text || "",
          file_uuids: fileUuids,
          model,
          // The "+" menu's switches for this new thread (the person's last choice).
          disabled_connectors: readLastChoice(),
          agent_uuid: agentUuid ?? undefined,
        });
        expectRun(result.run_uuid, result.conversation_uuid);
        onConversationStarted(result.conversation_uuid);
      }
    } catch (error) {
      onMessagePending?.(null);
      // The backend's own text where it has one — a 403, or a 409 "This agent was
      // deleted or is no longer shared with you…" for a conversation whose agent is gone.
      showApiErrorToast(error, "Couldn't send message — please try again.");
    }
  };

  if (!canChat) return null;

  const attach = (
    <motion.div {...shared("attach")} className="shrink-0">
      <ComposerPlusMenu conversationUuid={conversationUuid} />
    </motion.div>
  );
  const input = (
    <motion.div {...shared("input")} className={inline ? "min-w-0 flex-1" : "w-full"}>
      <PromptInputBody>
        <PromptInputTextarea
          ref={textareaRef}
          placeholder="Your message…"
          className="min-h-14 px-3 py-[18px] text-base/5 text-label placeholder:text-label-tertiary"
        />
      </PromptInputBody>
    </motion.div>
  );
  // Which companies the chat reads — on every thread, the list follows it too.
  const companyPill = (
    <motion.div {...shared("company")} className="min-w-0 shrink">
      <ChatScopePill />
    </motion.div>
  );
  // Drawn only when there is a model to choose; with one (today) the thread runs on
  // the backend's default and `model` stays unset.
  const modelPill = hasModelChoice(models.data) ? (
    <motion.div {...shared("model")} className="shrink-0">
      <ModelPicker value={model} onChange={setModel} />
    </motion.div>
  ) : null;
  const voiceMode = onStartVoice ? (
    <motion.div {...shared("voice")} className="shrink-0">
      <VoiceModeButton busy={voiceStarting} onStart={onStartVoice} />
    </motion.div>
  ) : null;
  const send = (
    <motion.div
      {...shared("send")}
      whileTap={reduceMotion ? undefined : { scale: 0.86 }}
      className="shrink-0"
    >
      <SendButton status={status} onStop={handleStop} />
    </motion.div>
  );

  return (
    <PromptInputProvider>
      <div className={cn("flex w-full flex-col gap-3", className)}>
        {/* The visible card is this motion wrapper, so a layout change animates it;
            the input group inside is made transparent. Radius in `style` so motion
            keeps it round while the card scales. */}
        <motion.div
          {...shared("card")}
          style={{ borderRadius: 24 }}
          className="border border-line bg-surface shadow-composer"
        >
          <PromptInput
            onSubmit={(message) => handleSubmit(message)}
            globalDrop
            multiple
            maxFiles={20}
            className={cn(
              // h-auto: the group's own "textarea as direct child" rule no longer
              // matches (the textarea sits in a motion wrapper) — without it the
              // group stays 36px tall.
              "[&>[data-slot=input-group]]:h-auto [&>[data-slot=input-group]]:rounded-3xl [&>[data-slot=input-group]]:border-0 [&>[data-slot=input-group]]:bg-transparent [&>[data-slot=input-group]]:shadow-none",
              inline
                ? "[&>[data-slot=input-group]]:flex-row [&>[data-slot=input-group]]:flex-wrap [&>[data-slot=input-group]]:items-center [&>[data-slot=input-group]]:px-3 [&>[data-slot=input-group]]:py-0.5"
                : "[&>[data-slot=input-group]]:flex-col",
            )}
          >
            <div className={cn("empty:hidden", inline && "basis-full")}>
              <PromptInputAttachmentsDisplay />
            </div>
            {inline ? (
              <>
                {attach}
                {input}
                <div className="flex shrink-0 items-center gap-2">
                  {companyPill}
                  {modelPill}
                  <TrailingActions status={status} send={send} voiceMode={voiceMode} />
                </div>
              </>
            ) : (
              <>
                {input}
                <PromptInputFooter className="w-full justify-between p-1.5">
                  <PromptInputTools className="gap-1.5">
                    {attach}
                    {companyPill}
                    {modelPill}
                  </PromptInputTools>
                  <TrailingActions status={status} send={send} voiceMode={voiceMode} />
                </PromptInputFooter>
              </>
            )}
          </PromptInput>
        </motion.div>
        {/* The bar lands first (it morphs from the thread's); the chips rise under it a
            beat later, and whatever follows them (`RiseIn` inside) a beat after that. */}
        {starters?.length ? (
          <RiseIn delay={0.1}>
            <StarterChips
              starters={starters}
              columns={starterColumns}
              onPick={(prompt) => handleSubmit({ text: prompt, files: [] })}
            />
          </RiseIn>
        ) : null}
      </div>
    </PromptInputProvider>
  );
}
