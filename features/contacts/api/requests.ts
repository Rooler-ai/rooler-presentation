/**
 * Thin wrappers over the generated core-contacts client — one adapter file to
 * fix if the backend relocates the tag on a regen.
 */
import {
  contactsCreateContact,
  contactsDeleteContact,
  contactsGetContact,
  contactsListContacts,
  contactsUpdateContact,
} from "@/shared/api/generated/contacts/contacts";
import type {
  OrgContactCreate,
  OrgContactUpdate,
  PersonContactCreate,
  PersonContactUpdate,
} from "@/shared/api/generated/models";

import type { ContactsListContactsParams } from "../model/types";

export const contactsApi = {
  list: (params: ContactsListContactsParams) => contactsListContacts(params),
  get: (uuid: string) => contactsGetContact(uuid),
  create: (data: PersonContactCreate | OrgContactCreate) => contactsCreateContact(data),
  update: (uuid: string, data: PersonContactUpdate | OrgContactUpdate) =>
    contactsUpdateContact(uuid, data),
  remove: (uuid: string) => contactsDeleteContact(uuid),
};
