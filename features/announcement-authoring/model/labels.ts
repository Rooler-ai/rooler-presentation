import type {
  OrganizationAnnouncementReadStatus,
  OrganizationAnnouncementWriteRepeat,
} from "@/shared/api/generated/models";

import type { AnnouncementPlacement } from "./template-catalog";

/** Plain-language names of the catalog's keys; an unknown key reads as itself. */
export const TEMPLATE_KEY_LABELS: Record<string, { label: string; description: string }> = {
  notice: { label: "Notice", description: "A title and text, with an optional button." },
  image_top: { label: "Image on top", description: "A picture above the title and text." },
  image_side: { label: "Image beside", description: "A picture next to the title and text." },
};

export const templateKeyLabel = (key: string | null | undefined): string =>
  (key && TEMPLATE_KEY_LABELS[key]?.label) || key || "—";

export const PLACEMENT_LABELS: Record<
  AnnouncementPlacement,
  { label: string; description: string }
> = {
  banner: { label: "Banner", description: "A strip across the top of the app." },
  corner: { label: "Corner", description: "A card in the bottom corner." },
  modal: { label: "Modal", description: "A window in the middle of the screen." },
};

export const placementLabel = (placement: string | null | undefined): string =>
  (placement && PLACEMENT_LABELS[placement as AnnouncementPlacement]?.label) || placement || "—";

export const REPEAT_OPTIONS: ReadonlyArray<{
  value: OrganizationAnnouncementWriteRepeat;
  label: string;
  description: string;
}> = [
  {
    value: "until_action",
    label: "Until they act on it",
    description: "Shown on every visit until the person closes it or opens its button.",
  },
  {
    value: "once",
    label: "Once",
    description: "Shown one time, then never again.",
  },
  {
    value: "always",
    label: "Every visit",
    description: "Shown on every visit while it is live, whatever the person did.",
  },
];

export const STATUS_LABELS: Record<OrganizationAnnouncementReadStatus, string> = {
  draft: "Draft",
  published: "Published",
  withdrawn: "Withdrawn",
};

export const statusLabel = (status: string): string =>
  STATUS_LABELS[status as OrganizationAnnouncementReadStatus] ?? status;
