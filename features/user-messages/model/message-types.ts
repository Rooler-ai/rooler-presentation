import type { UserMessageRead } from "@/shared/api/generated/models";

/**
 * `message_type` is a free string server-side — no enum in the spec, and the
 * only documented examples are "dispatch" and "notification". What makes it
 * finite in practice is the backend's own rule: **one template per user per
 * type**, and a type only matters if something renders it.
 *
 * So this registry is the FE's answer to "which types exist": the ones the app
 * actually consumes. Today that is `dispatch`, read by
 * `GET /trips/{uuid}/dispatch/preview` and by dispatching itself. Adding a type
 * here is what makes it appear on the settings page.
 *
 * A template whose type is not listed is still shown — the user (or another
 * client) may have created it, and hiding it would make it uneditable here.
 */
export interface KnownMessageType {
  type: string;
  label: string;
  /** What renders this template, in the user's terms. */
  description: string;
}

export const KNOWN_MESSAGE_TYPES: readonly KnownMessageType[] = [
  {
    type: "dispatch",
    label: "Dispatch message",
    description:
      "Sent to the driver when a trip is dispatched. Preview it from a load's ⋮ menu before sending.",
  },
] as const;

export const findKnownMessageType = (type: string | null | undefined) =>
  KNOWN_MESSAGE_TYPES.find((known) => known.type === type) ?? null;

export const messageTypeLabel = (type: string | null | undefined): string =>
  findKnownMessageType(type)?.label ?? type ?? "Template";

/**
 * A template with no `user_id` is a system default: it ships with the product,
 * it is what renders when the user has none of their own, and the backend only
 * lets the owner edit a template — so it is read-only here.
 */
export const isSystemMessage = (message: UserMessageRead): boolean =>
  message.user_id === null || message.user_id === undefined;
