import type { KeyboardEvent } from "react";

/**
 * Enter saves a task form wherever its focus is — a text box, or a picker
 * button it went back to after a pick (which Enter would otherwise reopen) —
 * and Shift+Enter breaks the line in a text area. Two exceptions keep their
 * own Enter: a `data-form-cancel` button, and an open picker, whose search box
 * is portalled out of the form's DOM and picks from its list.
 */
export const isSaveKey = (event: KeyboardEvent<HTMLFormElement>) =>
  event.key === "Enter" &&
  !event.nativeEvent.isComposing &&
  !(event.shiftKey && event.target instanceof HTMLTextAreaElement) &&
  event.target instanceof Element &&
  event.currentTarget.contains(event.target) &&
  !event.target.closest("[data-form-cancel]");
