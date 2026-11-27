/**
 * Announcement entity: what an announcement is drawn from, shared by the reader
 * (`features/announcements`) and the authoring page's live preview — the
 * placements, the template catalog this build draws (keys and the containers
 * each fits) and the template card itself.
 */
export * from "./model";
export * from "./ui";
export type {
  AnnouncementAction,
  AnnouncementAuthor,
  AnnouncementTemplate,
} from "@/shared/api/generated/models";
