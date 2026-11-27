/**
 * Changelog — the user-facing "What's new" page. The content is one file:
 * `model/changelog.ts`. Nothing links to the page yet; it is opened by URL.
 * Import from `@/features/changelog` only.
 */
export { ChangelogPage } from "./ui/changelog-page";
export {
  CHANGELOG,
  LATEST_RELEASE,
  type ChangeKind,
  type ChangelogItem,
  type ChangelogRelease,
} from "./model/changelog";
