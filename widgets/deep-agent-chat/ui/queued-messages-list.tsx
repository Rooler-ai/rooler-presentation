"use client";

/**
 * The messages waiting for the agent to finish its reply (`queued-messages.ts`), at the
 * end of the thread: each as the user's bubble, dimmed, with "Send now" (stops the
 * reply in progress, then this message goes first) and "Remove" under it.
 */
import { cn } from "@/shared/lib/cn";
import { Message, MessageContent } from "@/shared/ui/components/ai-elements/message";
import { useCancelDeepRunMutation, useDeepConversationRuns } from "@/features/deep-agent";
import { fromFileUIPart } from "../lib/bubble-attachment";
import {
  promoteQueuedMessage,
  removeQueuedMessage,
  useQueuedMessages,
} from "../lib/queued-messages";
import { BubbleAttachments } from "./bubble-attachments";
import { USER_BUBBLE } from "./message-bubble";
import { UserMessageText } from "./user-message-text";

const TEXT_BUTTON =
  "rounded-md px-1 text-xs/4 font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40";

export function QueuedMessagesList({ conversationUuid }: { conversationUuid: string }) {
  const queued = useQueuedMessages(conversationUuid);
  const { activeRunBuffers } = useDeepConversationRuns(conversationUuid);
  const cancelMutation = useCancelDeepRunMutation(conversationUuid);

  const sendNow = (id: string) => {
    promoteQueuedMessage(conversationUuid, id);
    // Stopping the reply frees the thread; the composer then sends the queue's head.
    activeRunBuffers
      .filter((buffer) => buffer.status === "streaming" || buffer.status === "pending")
      .forEach((buffer) => cancelMutation.mutate(buffer.runUuid));
  };

  return queued.map((message) => (
    <Message from="user" key={message.id}>
      <div className="flex flex-col items-end gap-2 opacity-60">
        <BubbleAttachments attachments={message.files.map(fromFileUIPart)} />
        {message.text && (
          <MessageContent className={USER_BUBBLE}>
            <UserMessageText>{message.text}</UserMessageText>
          </MessageContent>
        )}
      </div>
      <div className="flex items-center justify-end gap-2 self-end">
        <span className="text-xs/4 text-label-tertiary">Queued</span>
        <button
          type="button"
          onClick={() => sendNow(message.id)}
          className={cn(TEXT_BUTTON, "text-primary hover:text-primary/80")}
        >
          Send now
        </button>
        <button
          type="button"
          onClick={() => removeQueuedMessage(conversationUuid, message.id)}
          className={cn(TEXT_BUTTON, "text-label-secondary hover:text-label")}
        >
          Remove
        </button>
      </div>
    </Message>
  ));
}
