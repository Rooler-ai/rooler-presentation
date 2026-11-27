/**
 * Contacts feature types — re-exported from the generated core-contacts client
 * so the rest of the feature imports from a single, stable path.
 */
export type {
  ContactListResponse,
  ContactsListContactsParams,
  OrgContactRead,
  PersonContactRead,
} from "@/shared/api/generated/models";

import type {
  ContactsListContactsParams,
  OrgContactRead,
  PersonContactRead,
} from "@/shared/api/generated/models";

/**
 * `person` | `org`. Since `kind` became optional on `GET /core/contacts`
 * (BAC-370 follow-up) orval no longer emits a named enum for it — derived
 * from the params type so the feature keeps its stable name.
 */
export type ContactsListContactsKind = NonNullable<ContactsListContactsParams["kind"]>;

/** A row in the contacts table — either a person or an org contact. */
export type ContactRead = PersonContactRead | OrgContactRead;

/** Narrows a contact row to the org variant (org has a required `name`). */
export function isOrgContact(contact: ContactRead): contact is OrgContactRead {
  return "name" in contact;
}
