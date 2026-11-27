import type { ContactRead } from "../model/types";
import { isOrgContact } from "../model/types";

/** Short, locale-aware date — `Jun 17, 2026`. Returns "—" when missing. */
export const formatContactDate = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

/** Display name for a contact — org name, or the person's full/company name. */
export const getContactName = (contact: ContactRead): string => {
  if (isOrgContact(contact)) return contact.name || "—";
  const full = [contact.first_name, contact.last_name].filter(Boolean).join(" ").trim();
  return full || contact.company_name || "—";
};

/** Secondary descriptor — org type, or the person's job title. */
export const getContactSubtype = (contact: ContactRead): string | null =>
  isOrgContact(contact) ? (contact.org_type ?? null) : (contact.job_title ?? null);

/** `City, State` when present, otherwise whichever exists, else "—". */
export const getContactLocation = (contact: ContactRead): string => {
  const parts = [contact.city, contact.state].filter(Boolean);
  return parts.length ? parts.join(", ") : "—";
};

/** Multi-line postal address assembled from the parts that exist. */
export const getContactAddress = (contact: ContactRead): string | null => {
  const org = isOrgContact(contact);
  const line2 = [contact.city, contact.state, contact.postal_code].filter(Boolean).join(", ");
  const lines = [
    contact.address_line1,
    contact.address_line2,
    line2 || null,
    org ? null : (contact as { country?: string | null }).country,
  ].filter((part): part is string => Boolean(part && part.trim()));
  return lines.length ? lines.join("\n") : null;
};
