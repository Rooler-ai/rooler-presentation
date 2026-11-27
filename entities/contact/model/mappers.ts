import type {
  OrgContactRead as OrgContact,
  PersonContactRead as PersonContact,
} from "@/shared/api/generated/models";

export type Contact = PersonContact | OrgContact;

export type ContactComboboxOption = { value: string; label: string };
export type ContactEmailOption = { value: string; label: string };

export const mapPersonContactToComboboxOption = (p: PersonContact): ContactComboboxOption => ({
  value: p.uuid,
  label: `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim(),
});

export const mapOrgContactToComboboxOption = (o: OrgContact): ContactComboboxOption => ({
  value: o.uuid,
  label: o.name,
});

/** Email recipient option for org contacts that have an email address. */
export const mapOrgContactToEmailOption = (o: OrgContact): ContactEmailOption | null => {
  const email = o.email?.trim();
  if (!email) return null;

  const name = o.name?.trim();
  return {
    value: email,
    label: name ? `${name} (${email})` : email,
  };
};

export const mapContactToComboboxOption = (c: Contact): ContactComboboxOption =>
  c.kind === "person"
    ? mapPersonContactToComboboxOption(c as PersonContact)
    : mapOrgContactToComboboxOption(c as OrgContact);
