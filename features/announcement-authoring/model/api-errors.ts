import { isAxiosError } from "axios";

import { ApiError, httpStatusOf } from "@/shared/lib";

import type { AnnouncementFormField } from "./announcement-form";

/**
 * Where an authoring refusal belongs in the form. The backend answers a
 * template / audience 422 with an object detail
 * `{ "message", "field": "template.title" | "audience.uuids", "item"? }`, and
 * FastAPI's own validation with a list of `{ loc, msg }`; both are read here
 * (from the raw `AxiosError` or an `ApiError` wrapping one). Pure — tested by path.
 */

export type AnnouncementFieldError = {
  field: AnnouncementFormField;
  message: string;
  /** The audience item the author may not name (`detail.item`). */
  item: string | null;
};

const BACKEND_FIELD_TO_FORM: Record<string, AnnouncementFormField> = {
  name: "name",
  placement: "placement",
  starts_at: "starts_at",
  ends_at: "ends_at",
  repeat: "repeat",
  snooze_hours: "snooze_hours",
  max_impressions: "max_impressions",
  reshow_on_update: "reshow_on_update",
  requires_acknowledgement: "requires_acknowledgement",
  template: "title",
  "template.key": "template_key",
  "template.title": "title",
  "template.body": "body",
  "template.image_url": "image_url",
  "template.primary_action": "action_label",
  "template.primary_action.label": "action_label",
  "template.primary_action.href": "action_href",
  "template.dismiss_label": "dismiss_label",
  audience: "audience_uuids",
  "audience.kind": "audience_uuids",
  "audience.uuids": "audience_uuids",
};

/** A backend field path (`template.primary_action.href`, `audience.uuids.3`) → the form's field. */
export function formFieldOfBackendPath(path: string): AnnouncementFormField | null {
  const parts = path.split(".").filter((part) => part && !/^\d+$/.test(part));
  // FastAPI prefixes the body ("body.template.title") and may add a union branch name.
  if (parts[0] === "body") parts.shift();
  for (let length = parts.length; length > 0; length -= 1) {
    const field = BACKEND_FIELD_TO_FORM[parts.slice(0, length).join(".")];
    if (field) return field;
  }
  return null;
}

const rawDetail = (error: unknown): unknown => {
  if (isAxiosError(error))
    return (error.response?.data as { detail?: unknown } | undefined)?.detail;
  if (error instanceof ApiError && isAxiosError(error.originalError)) {
    return rawDetail(error.originalError);
  }
  return undefined;
};

/** The field a 422 names, with the backend's sentence; `null` when it names none. */
export function announcementFieldError(error: unknown): AnnouncementFieldError | null {
  if (httpStatusOf(error) !== 422) return null;
  const detail = rawDetail(error);

  if (Array.isArray(detail)) {
    for (const entry of detail) {
      if (typeof entry !== "object" || entry === null) continue;
      const { loc, msg } = entry as { loc?: unknown; msg?: unknown };
      if (!Array.isArray(loc)) continue;
      const field = formFieldOfBackendPath(loc.map(String).join("."));
      if (field) {
        return { field, message: typeof msg === "string" ? msg : "Check this field", item: null };
      }
    }
    return null;
  }

  if (typeof detail === "object" && detail !== null) {
    const { field, message, item } = detail as Record<string, unknown>;
    if (typeof field !== "string") return null;
    const formField = formFieldOfBackendPath(field);
    if (!formField) return null;
    return {
      field: formField,
      message: typeof message === "string" && message ? message : "Check this field",
      item: typeof item === "string" ? item : null,
    };
  }

  return null;
}

/** The image upload's refusal, as a line under the image field. */
export function imageUploadErrorMessage(error: unknown): string {
  const status = httpStatusOf(error);
  if (status === 413) return "The image is over 5 MB. Pick a smaller one.";
  if (status === 422) {
    const detail = rawDetail(error);
    if (typeof detail === "string" && detail) return detail;
    return "Use a JPEG, PNG, WebP or GIF image.";
  }
  return "Couldn't upload the image. Try again.";
}
