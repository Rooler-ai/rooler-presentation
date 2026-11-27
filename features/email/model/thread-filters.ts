import type { ThreadFilters } from "./thread-types";

export interface EmailThreadFilterState {
  folder: string;
  unread: "all" | "unread" | "read";
  dateAfter: Date | undefined;
  dateBefore: Date | undefined;
  subject: string;
}

export function buildEmailThreadFilters(state: EmailThreadFilterState): ThreadFilters {
  const filters: ThreadFilters = {};

  if (state.folder && state.folder !== "INBOX") {
    filters.in = state.folder;
  }

  if (state.unread === "unread") {
    filters.unread = true;
  } else if (state.unread === "read") {
    filters.unread = false;
  }

  if (state.dateAfter) {
    filters.latest_message_after = Math.floor(state.dateAfter.getTime() / 1000);
  }
  if (state.dateBefore) {
    filters.latest_message_before = Math.floor(state.dateBefore.getTime() / 1000);
  }

  if (state.subject) {
    filters.subject = state.subject;
  }

  return filters;
}

export const defaultEmailFilterState: EmailThreadFilterState = {
  folder: "INBOX",
  unread: "all",
  dateAfter: undefined,
  dateBefore: undefined,
  subject: "",
};

/** True when every filter sits at its default — the plain inbox list. */
export function isDefaultEmailFilterState(state: EmailThreadFilterState): boolean {
  return (
    state.folder === defaultEmailFilterState.folder &&
    state.unread === defaultEmailFilterState.unread &&
    !state.dateAfter &&
    !state.dateBefore &&
    !state.subject
  );
}
