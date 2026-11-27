import type { UserMessageRead } from "@/shared/api/generated/models";

import {
  KNOWN_MESSAGE_TYPES,
  findKnownMessageType,
  isSystemMessage,
  messageTypeLabel,
} from "./message-types";

/** One message type, with whatever currently renders it. */
export interface TemplateRow {
  type: string;
  label: string;
  description: string | null;
  /** The user's own template for this type, if they have written one. */
  own: UserMessageRead | null;
  /** The system default — what renders while `own` is null. */
  fallback: UserMessageRead | null;
}

/**
 * Rows are driven by the *types*, not by the list: the backend allows one
 * template per user per type, so a type is the unit a user configures. Every
 * known type appears even when unconfigured — that is how someone discovers
 * they can write one — and any other type present in the response is appended
 * so a template created elsewhere is never stranded off-screen.
 */
export const buildTemplateRows = (messages: UserMessageRead[]): TemplateRow[] => {
  const own = new Map<string, UserMessageRead>();
  const system = new Map<string, UserMessageRead>();

  for (const message of messages) {
    const type = message.message_type?.trim();
    if (!type) continue;
    (isSystemMessage(message) ? system : own).set(type, message);
  }

  const rows: TemplateRow[] = KNOWN_MESSAGE_TYPES.map((known) => ({
    type: known.type,
    label: known.label,
    description: known.description,
    own: own.get(known.type) ?? null,
    fallback: system.get(known.type) ?? null,
  }));

  const seen = new Set(rows.map((row) => row.type));
  for (const type of [...own.keys(), ...system.keys()]) {
    if (seen.has(type)) continue;
    seen.add(type);
    rows.push({
      type,
      label: messageTypeLabel(type),
      description: findKnownMessageType(type)?.description ?? null,
      own: own.get(type) ?? null,
      fallback: system.get(type) ?? null,
    });
  }

  return rows;
};
