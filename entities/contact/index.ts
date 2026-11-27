/**
 * Contact entity — публичный API (список/создание/ключи кеша).
 * Импорт только из `@entities/contact` (без `features` → `features`).
 */
export * from "./model";
export * from "./lib";
export * from "./ui";
export { contactsApi, contactKeys } from "./api";
export {
  useContactsListQuery,
  useCreateContactMutation,
  type ContactsListQueryParams,
} from "./hooks";
