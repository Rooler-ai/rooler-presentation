import {
  type AnnouncementPlacement,
  type AnnouncementTemplate,
  isAnnouncementPlacement,
  isHttpsImageUrl,
  isKnownTemplateKey,
  templateFitsPlacement,
  templateHasImage,
} from "@/entities/announcement";
import type {
  AnnouncementActiveResponse,
  AnnouncementDelivery,
  AnnouncementEventCreateEvent,
} from "@/shared/api/generated/models";

export { ANNOUNCEMENT_PLACEMENTS, type AnnouncementPlacement } from "@/entities/announcement";

/** What every announcement carries, whatever it is drawn from. */
type AnnouncementBase = {
  /** The announcement's uuid: what `shown` / `dismissed` / … are reported by. */
  id: string;
  /** Changes when the content changes (`updated_at`): a new version is a new showing. */
  version: string;
  placement: AnnouncementPlacement;
  /** `false` = no close control: it leaves only through an action of its own. */
  dismissible: boolean;
  /** Closes itself after this long (a `dismissed`); `null` = stays. */
  autoCloseSeconds: number | null;
  /** Asks for "I acknowledge"; only `acknowledged` ends it (a dismissal closes it for now). */
  requiresAcknowledgement: boolean;
  /** The organization's name on its own announcement; `null` on Rooler's. */
  authorName: string | null;
};

/**
 * Ready-made HTML (Rooler's) shown inside one of the app's containers. The HTML
 * is the author's; the container (where it sits, its size, the close button,
 * how it enters and leaves) is ours. Every rule about who sees it and when is
 * the backend's (`GET /announcements/active`) — nothing here decides that.
 */
export type HtmlAnnouncement = AnnouncementBase & {
  kind: "html";
  /** The sanitized fragment for the theme that was asked for. */
  html: string;
};

/** An organization's announcement drawn from a template — plain text, no HTML. */
export type TemplateAnnouncement = AnnouncementBase & {
  kind: "template";
  template: AnnouncementTemplate;
};

export type Announcement = HtmlAnnouncement | TemplateAnnouncement;

/** One showing: the announcement at one version of its content. */
export const showingKey = (announcement: Pick<Announcement, "id" | "version">): string =>
  `${announcement.id}:${announcement.version}`;

const base = (item: AnnouncementDelivery, placement: AnnouncementPlacement): AnnouncementBase => ({
  id: item.uuid,
  version: item.updated_at,
  placement,
  dismissible: item.dismissible,
  autoCloseSeconds:
    typeof item.auto_close_seconds === "number" && item.auto_close_seconds > 0
      ? item.auto_close_seconds
      : null,
  requiresAcknowledgement: item.requires_acknowledgement === true,
  authorName: item.author?.scope === "organization" ? item.author.name?.trim() || null : null,
});

/** A template this build draws in that container, with what its design needs. */
const isDrawableTemplate = (
  template: AnnouncementTemplate | null | undefined,
  placement: AnnouncementPlacement,
): template is AnnouncementTemplate =>
  !!template &&
  typeof template.title === "string" &&
  templateFitsPlacement(template.key, placement) &&
  isKnownTemplateKey(template.key) &&
  (!templateHasImage(template.key) || isHttpsImageUrl(template.image_url));

const toAnnouncement = (item: AnnouncementDelivery): Announcement | null => {
  if (!isAnnouncementPlacement(item.placement)) return null;
  const placement = item.placement;
  if (item.content_type === "html") {
    return typeof item.html === "string"
      ? { ...base(item, placement), kind: "html", html: item.html }
      : null;
  }
  if (item.content_type === "template") {
    return isDrawableTemplate(item.template, placement)
      ? { ...base(item, placement), kind: "template", template: item.template }
      : null;
  }
  return null;
};

/**
 * The announcements the app can draw, in the backend's order. What this build
 * cannot draw — an unknown `content_type`, placement or template key, a
 * template in a container it is not designed for, an image template without an
 * https image — is left out (and so never reported `shown`) rather than drawn
 * wrong: the backend adds kinds before the frontend learns them.
 */
export const toAnnouncements = (response: AnnouncementActiveResponse | undefined): Announcement[] =>
  (response?.items ?? []).flatMap((item) => {
    const announcement = toAnnouncement(item);
    return announcement ? [announcement] : [];
  });

/**
 * The one to show now: the first the person has not already closed in this
 * visit. The backend may keep an announcement due after a close (`repeat:
 * always` means "on every entry", an unacknowledged one comes back on the next
 * entry) — within one visit a closed one stays closed.
 */
export const pickAnnouncement = <T extends Pick<Announcement, "id" | "version">>(
  announcements: readonly T[],
  closedShowings: ReadonlySet<string>,
): T | null =>
  announcements.find((announcement) => !closedShowings.has(showingKey(announcement))) ?? null;

/**
 * Whether what the person did takes the announcement off the screen for this
 * visit. A dismissal and an acknowledgement do; following the action does too —
 * unless an acknowledgement is asked: then it stays until acknowledged or dismissed.
 */
export const endsShowing = (
  event: AnnouncementEventCreateEvent,
  requiresAcknowledgement: boolean,
): boolean => {
  switch (event) {
    case "dismissed":
    case "acknowledged":
      return true;
    case "followed":
      return !requiresAcknowledgement;
    default:
      return false;
  }
};
