"use client";

/**
 * Messages written while the agent is still replying. Sending one at once would fork
 * the conversation: the backend keeps a tree, and the new message and the reply in
 * progress would both hang off the same parent (that is what a "1 of 2" switcher on a
 * user message came from). So they wait here, per conversation, and the composer
 * sends the first one as soon as the reply is done — or at once when the user picks
 * "Send now", which stops the reply first.
 *
 * Browser memory only: a reload drops the queue, like any unsent draft.
 */
import { useSyncExternalStore } from "react";
import type { FileUIPart } from "ai";

export interface QueuedMessage {
  id: string;
  text: string;
  files: FileUIPart[];
}

const EMPTY: QueuedMessage[] = [];
const queues = new Map<string, QueuedMessage[]>();
const listeners = new Set<() => void>();

const read = (conversationUuid: string) => queues.get(conversationUuid) ?? EMPTY;

function write(conversationUuid: string, next: QueuedMessage[]) {
  if (next.length === 0) queues.delete(conversationUuid);
  else queues.set(conversationUuid, next);
  listeners.forEach((listener) => listener());
}

let sequence = 0;

export function enqueueMessage(
  conversationUuid: string,
  message: Omit<QueuedMessage, "id">,
): QueuedMessage {
  sequence += 1;
  const queued = { ...message, id: `queued-${sequence}` };
  write(conversationUuid, [...read(conversationUuid), queued]);
  return queued;
}

export function removeQueuedMessage(conversationUuid: string, id: string) {
  write(
    conversationUuid,
    read(conversationUuid).filter((message) => message.id !== id),
  );
}

const sentNow = new Set<string>();

/**
 * "Send now": moves one message to the head of its queue and marks the conversation,
 * so the composer holds the send for a moment after the reply is stopped — a message
 * sent the instant a run is cancelled can hang on the backend (seen 2026-09-29: the
 * new run stuck in `running`; ~1s later it went through at normal speed).
 */
export function promoteQueuedMessage(conversationUuid: string, id: string) {
  const queue = read(conversationUuid);
  const message = queue.find((candidate) => candidate.id === id);
  if (!message) return;
  sentNow.add(conversationUuid);
  write(conversationUuid, [message, ...queue.filter((candidate) => candidate.id !== id)]);
}

/** Whether the next send follows a "Send now" (and so a cancel). */
export function hasSentNowMark(conversationUuid: string): boolean {
  return sentNow.has(conversationUuid);
}

export function clearSentNowMark(conversationUuid: string) {
  sentNow.delete(conversationUuid);
}

/** Takes the next message off its queue, for sending. */
export function takeNextQueuedMessage(conversationUuid: string): QueuedMessage | undefined {
  const [next, ...rest] = read(conversationUuid);
  if (next) write(conversationUuid, rest);
  return next;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useQueuedMessages(conversationUuid: string | null): QueuedMessage[] {
  return useSyncExternalStore(
    subscribe,
    () => (conversationUuid ? read(conversationUuid) : EMPTY),
    () => EMPTY,
  );
}
