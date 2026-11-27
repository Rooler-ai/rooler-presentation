import type { SupportMessage } from "@/shared/lib/posthog";

import { isSameCalendarDay } from "./support-format";

/** Messages from the same author this close together share one avatar and one time. */
const GROUP_WINDOW_MS = 5 * 60_000;

/** Who a reply is signed by when the API names nobody — and the chat's own name. */
export const SUPPORT_TEAM_NAME = "Rooler Support";

export interface MessageGroup {
  /** The first message's id — stable while the group grows. */
  key: string;
  fromCustomer: boolean;
  authorName: string;
  isAi: boolean;
  messages: SupportMessage[];
}

/** The name over a message: "You" for the customer's own, the author's otherwise. */
export const authorNameOf = (message: SupportMessage): string =>
  message.author_type === "customer" ? "You" : message.author_name?.trim() || SUPPORT_TEAM_NAME;

/**
 * A thread as a messenger draws it: consecutive messages of one author, on one
 * day and no more than five minutes apart, form one group under one name.
 */
export function groupMessages(messages: readonly SupportMessage[]): MessageGroup[] {
  const groups: MessageGroup[] = [];
  for (const message of messages) {
    const fromCustomer = message.author_type === "customer";
    const authorName = authorNameOf(message);
    const last = groups.at(-1);
    const lastMessage = last?.messages.at(-1);
    if (
      last &&
      lastMessage &&
      last.fromCustomer === fromCustomer &&
      last.authorName === authorName &&
      isSameCalendarDay(lastMessage.created_at, message.created_at) &&
      new Date(message.created_at).getTime() - new Date(lastMessage.created_at).getTime() <
        GROUP_WINDOW_MS
    ) {
      last.messages.push(message);
    } else {
      groups.push({
        key: message.id,
        fromCustomer,
        authorName,
        isAi: message.author_type === "AI",
        messages: [message],
      });
    }
  }
  return groups;
}
