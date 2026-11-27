import { format } from "date-fns";
import { z } from "zod";

import { isHttpsImageUrl } from "@/entities/announcement";
import {
  OrganizationAnnouncementWriteRepeat,
  type AnnouncementTemplate,
  type OrganizationAnnouncementRead,
  type OrganizationAnnouncementUpdate,
  type OrganizationAnnouncementWrite,
} from "@/shared/api/generated/models";

import {
  AUDIENCE_UUIDS_MAX,
  audienceFromForm,
  isWebAudienceKind,
  WEB_AUDIENCE_KINDS,
  type WebAudienceKind,
} from "./audience";
import {
  ACTION_HREF_MAX_LENGTH,
  ANNOUNCEMENT_PLACEMENTS,
  findTemplateKind,
  IMAGE_URL_MAX_LENGTH,
  placementForKind,
  type AnnouncementPlacement,
  type TemplateKind,
} from "./template-catalog";

/**
 * The announcement form (Administration › General › Announcements): values,
 * the schema built from the template catalog, read → values, values → create /
 * PATCH body. Web surface only — `surface: "web"`, never `send_push` (the
 * driver-app target is a later step). Pure — tested by path.
 */

export const ANNOUNCEMENT_REPEATS = Object.values(OrganizationAnnouncementWriteRepeat);
export type AnnouncementRepeat = (typeof ANNOUNCEMENT_REPEATS)[number];

export const ANNOUNCEMENT_NAME_MAX_LENGTH = 200;
export const SNOOZE_HOURS_MAX = 8760;

export type AnnouncementFormValues = {
  name: string;
  template_key: string;
  placement: AnnouncementPlacement | "";
  title: string;
  body: string;
  image_url: string;
  action_label: string;
  action_href: string;
  dismiss_label: string;
  audience_kind: WebAudienceKind;
  audience_uuids: string[];
  /** Local `YYYY-MM-DDTHH:MM` (`DateTimeField`), `""` = unset. */
  starts_at: string;
  ends_at: string;
  repeat: AnnouncementRepeat;
  /** Text boxes: digits only, `""` = 0 / none. */
  snooze_hours: string;
  max_impressions: string;
  reshow_on_update: boolean;
  requires_acknowledgement: boolean;
};

export type AnnouncementFormField = keyof AnnouncementFormValues;

// ---------------------------------------------------------------------------
// Dates — the form holds local wall time, the API wants an offset.

/** `YYYY-MM-DDTHH:MM` (local) → ISO with this browser's offset; `null` when empty or invalid. */
export function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value.length === 16 ? `${value}:00` : value);
  if (Number.isNaN(date.getTime())) return null;
  return format(date, "yyyy-MM-dd'T'HH:mm:ssxxx");
}

/** ISO (any offset) → local `YYYY-MM-DDTHH:MM`; `""` when empty or invalid. */
export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

// ---------------------------------------------------------------------------
// Read → values

/** Blank values for "New announcement": the catalog's first key, its first placement. */
export function newAnnouncementFormValues(
  kinds: readonly TemplateKind[] = [],
): AnnouncementFormValues {
  const kind = kinds[0] ?? null;
  return {
    name: "",
    template_key: kind?.key ?? "",
    placement: placementForKind(kind, ""),
    title: "",
    body: "",
    image_url: "",
    action_label: "",
    action_href: "",
    dismiss_label: "",
    audience_kind: "organization",
    audience_uuids: [],
    starts_at: "",
    ends_at: "",
    repeat: "until_action",
    snooze_hours: "0",
    max_impressions: "",
    reshow_on_update: false,
    requires_acknowledgement: false,
  };
}

/** A stored announcement as form values (a driver-app audience reads as "Everyone" — never edited here). */
export function announcementToFormValues(
  read: OrganizationAnnouncementRead,
): AnnouncementFormValues {
  const template = read.template ?? null;
  const audience = read.audience;
  const kind = isWebAudienceKind(audience.kind) ? audience.kind : "organization";
  const uuids = kind !== "organization" && "uuids" in audience ? [...audience.uuids] : [];
  const placement = (ANNOUNCEMENT_PLACEMENTS as readonly string[]).includes(read.placement)
    ? (read.placement as AnnouncementPlacement)
    : "";
  return {
    name: read.name ?? "",
    template_key: template?.key ?? "",
    placement,
    title: template?.title ?? "",
    body: template?.body ?? "",
    image_url: template?.image_url ?? "",
    action_label: template?.primary_action?.label ?? "",
    action_href: template?.primary_action?.href ?? "",
    dismiss_label: template?.dismiss_label ?? "",
    audience_kind: kind,
    audience_uuids: uuids,
    starts_at: isoToLocalInput(read.starts_at),
    ends_at: isoToLocalInput(read.ends_at),
    repeat: (ANNOUNCEMENT_REPEATS as readonly string[]).includes(read.repeat)
      ? (read.repeat as AnnouncementRepeat)
      : "until_action",
    snooze_hours: String(read.snooze_hours ?? 0),
    max_impressions: read.max_impressions == null ? "" : String(read.max_impressions),
    reshow_on_update: Boolean(read.reshow_on_update),
    requires_acknowledgement: Boolean(read.requires_acknowledgement),
  };
}

// ---------------------------------------------------------------------------
// Schema

/** `primary_action.href` on the web: an app path (`/loads`, not `//…`) or `https://…`. */
export const isValidActionHref = (href: string): boolean =>
  /^\/(?!\/)/.test(href) || /^https:\/\/[^\s/]+/i.test(href);

const isDigits = (value: string) => /^\d+$/.test(value);

/** Text kept as typed, minus the ends (inner line breaks stay); CRLF → LF. */
export const cleanText = (value: string): string => value.replace(/\r\n?/g, "\n").trim();

export const ACKNOWLEDGEMENT_WITH_ONCE_MESSAGE =
  "An announcement shown once can't ask for an acknowledgement — pick another repeat.";
export const ACKNOWLEDGEMENT_WITH_CAP_MESSAGE =
  "An announcement with a show limit can't ask for an acknowledgement — clear the limit.";

/**
 * The form's schema for the catalog the page loaded: the key's placements and
 * each field's `required` / `max_length`; a field the key does not list is not
 * checked (and not sent). Rules the backend 422s on are mirrored here.
 */
export function buildAnnouncementFormSchema(kinds: readonly TemplateKind[]) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, "Name is required")
        .max(ANNOUNCEMENT_NAME_MAX_LENGTH, `Up to ${ANNOUNCEMENT_NAME_MAX_LENGTH} characters`),
      template_key: z.string().min(1, "Pick a template"),
      placement: z.string(),
      title: z.string(),
      body: z.string(),
      image_url: z.string(),
      action_label: z.string(),
      action_href: z.string(),
      dismiss_label: z.string(),
      audience_kind: z.enum(WEB_AUDIENCE_KINDS),
      audience_uuids: z.array(z.string()),
      starts_at: z.string(),
      ends_at: z.string(),
      repeat: z.enum(ANNOUNCEMENT_REPEATS),
      snooze_hours: z.string(),
      max_impressions: z.string(),
      reshow_on_update: z.boolean(),
      requires_acknowledgement: z.boolean(),
    })
    .superRefine((values, ctx) => {
      const issue = (path: AnnouncementFormField, message: string) =>
        ctx.addIssue({ code: "custom", path: [path], message });

      const kind = findTemplateKind(kinds, values.template_key);
      if (values.template_key && !kind && kinds.length > 0) {
        issue("template_key", "This template is no longer offered — pick another");
      }
      if (!values.placement) issue("placement", "Pick where it shows");
      else if (kind && !kind.placements.includes(values.placement as AnnouncementPlacement)) {
        issue("placement", "This template can't show there — pick another place");
      }

      const fields = kind?.fields ?? {};
      const checkText = (
        path: AnnouncementFormField,
        value: string,
        rule: { required: boolean; maxLength: number | null } | undefined,
        requiredMessage: string,
      ) => {
        if (!rule) return;
        const text = cleanText(value);
        if (rule.required && !text) issue(path, requiredMessage);
        else if (rule.maxLength && text.length > rule.maxLength) {
          issue(path, `Up to ${rule.maxLength} characters`);
        }
      };
      // The title is required by the schema of every template, whatever the catalog says.
      checkText(
        "title",
        values.title,
        fields.title ?? { required: true, maxLength: 120 },
        "Title is required",
      );
      checkText("body", values.body, fields.body, "Text is required");
      checkText("dismiss_label", values.dismiss_label, fields.dismiss_label, "Required");

      if (fields.image_url) {
        const url = values.image_url.trim();
        if (fields.image_url.required && !url) issue("image_url", "Add an image");
        else if (url && !isHttpsImageUrl(url)) issue("image_url", "Use an https:// image");
        else if (url.length > (fields.image_url.maxLength ?? IMAGE_URL_MAX_LENGTH)) {
          issue("image_url", "The image address is too long");
        }
      }

      if (fields.primary_action) {
        const label = values.action_label.trim();
        const href = values.action_href.trim();
        const rule = fields.primary_action;
        if (rule.required && !label) issue("action_label", "Button text is required");
        if (rule.required && !href) issue("action_href", "Button link is required");
        if (label && !href) issue("action_href", "Add where the button goes");
        if (href && !label) issue("action_label", "Add the button's text");
        if (label && rule.maxLength && label.length > rule.maxLength) {
          issue("action_label", `Up to ${rule.maxLength} characters`);
        }
        if (href && !isValidActionHref(href)) {
          issue("action_href", "Use an app path like /loads or an https:// link");
        } else if (href.length > ACTION_HREF_MAX_LENGTH) {
          issue("action_href", `Up to ${ACTION_HREF_MAX_LENGTH} characters`);
        }
      }

      if (values.audience_kind !== "organization") {
        const count = new Set(values.audience_uuids.filter(Boolean)).size;
        if (count === 0) issue("audience_uuids", "Pick at least one");
        else if (count > AUDIENCE_UUIDS_MAX) issue("audience_uuids", `Up to ${AUDIENCE_UUIDS_MAX}`);
      }

      const startsAt = localInputToIso(values.starts_at);
      const endsAt = localInputToIso(values.ends_at);
      if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
        issue("ends_at", "Ends after it starts");
      }

      const snooze = values.snooze_hours.trim();
      if (snooze && (!isDigits(snooze) || Number(snooze) > SNOOZE_HOURS_MAX)) {
        issue("snooze_hours", `0 to ${SNOOZE_HOURS_MAX} hours`);
      }
      const cap = values.max_impressions.trim();
      if (cap && (!isDigits(cap) || Number(cap) < 1)) {
        issue("max_impressions", "A whole number, 1 or more");
      }

      if (values.requires_acknowledgement) {
        if (values.repeat === "once") {
          issue("requires_acknowledgement", ACKNOWLEDGEMENT_WITH_ONCE_MESSAGE);
        } else if (cap) {
          issue("requires_acknowledgement", ACKNOWLEDGEMENT_WITH_CAP_MESSAGE);
        }
      }
    });
}

// ---------------------------------------------------------------------------
// Values → body

/** The `template` object, with only the fields the key lists (an unlisted one is a 422). */
export function templateFromForm(
  values: AnnouncementFormValues,
  kind: TemplateKind | null,
): AnnouncementTemplate {
  const fields = kind?.fields ?? {};
  const template: AnnouncementTemplate = {
    key: values.template_key,
    title: cleanText(values.title),
  };
  if (fields.body) template.body = cleanText(values.body) || null;
  if (fields.image_url) template.image_url = values.image_url.trim() || null;
  if (fields.primary_action) {
    const label = values.action_label.trim();
    const href = values.action_href.trim();
    template.primary_action = label && href ? { label, href } : null;
  }
  if (fields.dismiss_label) template.dismiss_label = values.dismiss_label.trim() || null;
  return template;
}

const optionalCount = (value: string): number | null => {
  const text = value.trim();
  return text && isDigits(text) ? Number(text) : null;
};

/** `POST /announcements/manage` body (validated values): a web template draft. */
export function announcementFormToWrite(
  values: AnnouncementFormValues,
  kinds: readonly TemplateKind[],
): OrganizationAnnouncementWrite {
  const kind = findTemplateKind(kinds, values.template_key);
  const audience = audienceFromForm(values.audience_kind, values.audience_uuids) ?? {
    kind: "organization" as const,
  };
  return {
    name: values.name.trim(),
    surface: "web",
    placement: (values.placement || "modal") as AnnouncementPlacement,
    content_type: "template",
    template: templateFromForm(values, kind),
    starts_at: localInputToIso(values.starts_at),
    ends_at: localInputToIso(values.ends_at),
    repeat: values.repeat,
    snooze_hours: optionalCount(values.snooze_hours) ?? 0,
    max_impressions: optionalCount(values.max_impressions),
    reshow_on_update: values.reshow_on_update,
    requires_acknowledgement: values.requires_acknowledgement,
    audience,
  };
}

/** The keys a PATCH may carry (never `surface`, `content_type` or `send_push` from this page). */
const PATCH_KEYS = [
  "name",
  "placement",
  "template",
  "starts_at",
  "ends_at",
  "repeat",
  "snooze_hours",
  "max_impressions",
  "reshow_on_update",
  "requires_acknowledgement",
  "audience",
] as const satisfies readonly (keyof OrganizationAnnouncementUpdate &
  keyof OrganizationAnnouncementWrite)[];

/** Order-independent equality for the body's plain JSON values. */
const sameValue = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (a == null || b == null) return (a ?? null) === (b ?? null);
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => sameValue(item, b[index]));
  }
  if (typeof a === "object" && typeof b === "object") {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of keys) {
      if (!sameValue((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])) {
        return false;
      }
    }
    return true;
  }
  return false;
};

/**
 * `PATCH /announcements/manage/{uuid}` body: only the top-level fields that
 * differ from the stored announcement. Both sides go through the same builder,
 * so a value the form only re-formats (a date's offset, a trimmed text) is not
 * a change; `template` and `audience` go whole when anything inside changed.
 */
export function announcementFormToUpdate(
  values: AnnouncementFormValues,
  read: OrganizationAnnouncementRead,
  kinds: readonly TemplateKind[],
): OrganizationAnnouncementUpdate {
  const next = announcementFormToWrite(values, kinds);
  const previous = announcementFormToWrite(announcementToFormValues(read), kinds);
  const body: Record<string, unknown> = {};
  for (const key of PATCH_KEYS) {
    if (!sameValue(next[key], previous[key])) body[key] = next[key] ?? null;
  }
  return body as OrganizationAnnouncementUpdate;
}

// ---------------------------------------------------------------------------
// Lifecycle

export const canPublishAnnouncement = (status: string | null | undefined) =>
  status === "draft" || status === "withdrawn";
export const canWithdrawAnnouncement = (status: string | null | undefined) =>
  status === "published";
export const canArchiveAnnouncement = (status: string | null | undefined) =>
  status === "draft" || status === "withdrawn";
