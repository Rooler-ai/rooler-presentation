/** App-relative paths of the authoring pages (pass through `ScopedLink` / `useScopedRouter`). */
export const ANNOUNCEMENTS_LIST_PATH = "/company-settings/announcements";
export const NEW_ANNOUNCEMENT_PATH = `${ANNOUNCEMENTS_LIST_PATH}/new`;
export const announcementEditPath = (announcementUuid: string) =>
  `${ANNOUNCEMENTS_LIST_PATH}/${encodeURIComponent(announcementUuid)}`;
