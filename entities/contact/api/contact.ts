import {
  contactsListContacts,
  contactsGetContact,
  contactsCreateContact,
  contactsUpdateContact,
  contactsDeleteContact,
} from "@/shared/api/generated/contacts/contacts";

export const contactsApi = {
  listContacts: contactsListContacts,
  getContactDetail: contactsGetContact,
  createContact: contactsCreateContact,
  updateContact: contactsUpdateContact,
  deleteContact: contactsDeleteContact,
};
