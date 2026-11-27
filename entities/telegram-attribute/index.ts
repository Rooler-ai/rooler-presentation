/**
 * `telegram-attribute` entity — cross-feature primitives.
 *
 * Owns the mapping of Telegram chats ↔ drivers/loads, so `features/telegram`,
 * `features/live-board`, the chat widget and notification cards can share one
 * source of truth without crossing feature boundaries. Import from
 * `@/entities/telegram-attribute` only.
 *
 * The list lives in the TanStack Query cache, not a persisted Zustand store —
 * see the note in `hooks/use-telegram-attributes.ts` for why that changed.
 */
export { telegramAttributeKeys } from "./model/query-keys";

export {
  useTelegramAttributesQuery,
  readTelegramAttributes,
  useTelegramAttributes,
  useTelegramAttributesList,
  useCreateTelegramAttribute,
  useDeleteTelegramAttribute,
  useGetAttributesByDriverId,
} from "./hooks/use-telegram-attributes";
