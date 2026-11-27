/**
 * Bridge entry: timeline UI lives in `features/timeline`.
 * `DetailNotesActivitySection` stays in shared; see eslint override for this file.
 */
export { TimelineSection as default } from "@/features/timeline/ui/timeline-section";
export { ActivityFeed, type ActivityFeedProps } from "@/features/timeline/ui/activity-feed";
