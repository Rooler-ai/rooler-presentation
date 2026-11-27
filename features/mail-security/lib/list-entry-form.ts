import { z } from "zod";

import {
  MailSecurityListEntryCreateList,
  MailSecurityListEntryCreateMatch,
  type MailSecurityListEntryCreate,
} from "@/shared/api/generated/models";

/**
 * The Add entry dialog of an approve / block list — a mailbox's personal lists
 * (`POST /mail-security/mailboxes/{connection_uuid}/lists`) and the
 * organization's (`POST /mail-security/lists`) share it: approve or block one
 * sender address or a whole domain, with an optional note and expiry date.
 */

/** `example.com`, `mail.tq1.co.uk` — at least two labels, letters / digits / hyphens. */
const DOMAIN_PATTERN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** What the user typed, trimmed and lowercased; a domain loses a leading `@`. */
export const normalizeListEntryValue = (
  match: MailSecurityListEntryCreateMatch,
  raw: string,
): string => {
  const value = raw.trim().toLowerCase();
  return match === "domain" ? value.replace(/^@+/, "") : value;
};

/** `yyyy-mm-dd` of today in the viewer's time zone. */
export const todayIsoDate = (now: Date = new Date()): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

export const listEntryFormSchema = z
  .object({
    list: z.enum(MailSecurityListEntryCreateList),
    match: z.enum(MailSecurityListEntryCreateMatch),
    value: z.string(),
    note: z.string().trim().max(500, "Keep the note under 500 characters."),
    /** `yyyy-mm-dd` from the date field; `""` = never expires. */
    expires_on: z.string(),
  })
  .superRefine((values, ctx) => {
    const value = normalizeListEntryValue(values.match, values.value);
    if (!value) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: values.match === "address" ? "Enter an email address." : "Enter a domain.",
      });
    } else if (value.length > 320) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "That's too long." });
    } else if (values.match === "address" && !z.email().safeParse(value).success) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "Enter a valid email address, like name@example.com.",
      });
    } else if (values.match === "domain" && !DOMAIN_PATTERN.test(value)) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "Enter a valid domain, like example.com.",
      });
    }
    if (values.expires_on && values.expires_on < todayIsoDate()) {
      ctx.addIssue({
        code: "custom",
        path: ["expires_on"],
        message: "Pick today or a later date.",
      });
    }
  });

export type ListEntryFormValues = z.infer<typeof listEntryFormSchema>;

export const LIST_ENTRY_DEFAULTS: ListEntryFormValues = {
  list: "block",
  match: "address",
  value: "",
  note: "",
  expires_on: "",
};

/** The end of the picked day in the viewer's time zone, as an ISO date-time. */
export const expiresOnToIso = (isoDate: string): string => {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year!, month! - 1, day!, 23, 59, 59).toISOString();
};

/** The POST body: value normalized, an empty note / date left out. */
export const listEntryFormToCreate = (values: ListEntryFormValues): MailSecurityListEntryCreate => {
  const body: MailSecurityListEntryCreate = {
    list: values.list,
    match: values.match,
    value: normalizeListEntryValue(values.match, values.value),
  };
  const note = values.note.trim();
  if (note) body.note = note;
  if (values.expires_on) body.expires_at = expiresOnToIso(values.expires_on);
  return body;
};
