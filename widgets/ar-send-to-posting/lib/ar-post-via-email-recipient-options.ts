import type { Option } from "@/shared/ui/components/multiselect";
import {
  mapOrgContactToEmailOption,
  type Contact,
  type OrgContact,
} from "@entities/contact";

export const emailsToRecipientOptions = (emails: string[]): Option[] =>
  emails.map((email) => ({ value: email, label: email }));

export const recipientOptionsToEmails = (options: Option[]): string[] =>
  options.map((option) => option.value.trim()).filter(Boolean);

export const buildFactorEmailContactOptions = (
  contacts: Array<Contact | { kind?: string; [key: string]: unknown }>,
): Option[] => {
  const seen = new Set<string>();
  const options: Option[] = [];

  for (const contact of contacts) {
    if (contact.kind !== "org") continue;

    const option = mapOrgContactToEmailOption(contact as OrgContact);
    if (!option) continue;

    const key = option.value.toLowerCase();
    if (seen.has(key)) continue;

    seen.add(key);
    options.push(option);
  }

  return options.sort((a, b) => a.label.localeCompare(b.label));
};
