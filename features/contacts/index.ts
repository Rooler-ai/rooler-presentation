/**
 * Contacts — read-only directory of person/org contacts backed by
 * `/api/v1/core/contacts`. Import from `@/features/contacts` only.
 */
export { contactKeys } from "./api/query-keys";
export { useInfiniteContactsQuery, type ContactsQueryParams } from "./hooks/use-contacts-query";
export { useContactDetailQuery } from "./hooks/use-contact-detail-query";
export {
  useCreateContactMutation,
  useUpdateContactMutation,
  useDeleteContactMutation,
} from "./hooks/use-contact-mutations";
export { ContactsTable } from "./ui/contacts-table";
export { ContactFormDrawer, type ContactFormDrawerProps } from "./ui/contact-form-drawer";
export { ContactDetailDrawer, type ContactDetailDrawerProps } from "./ui/contact-detail-drawer";
export type { ContactRead } from "./model/types";
