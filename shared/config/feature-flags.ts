/**
 * Build-time switches for features that exist in the code but are not ready
 * for customers. Each is a plain constant on purpose: flipping one is a
 * one-line PR, and nothing here should ever be decided per request.
 */

/**
 * Human Resources › Dispatchers: the list (`/hr/dispatchers`) and a
 * dispatcher's page (`/hr/dispatchers/[uuid]`). Parked from 2026-09-22 while
 * BAC-429 was open; opened 2026-11-05 on the user's word with the backend at
 * work on it; parked again 2026-11-23, again on the user's word: the page is
 * not needed for now. Nothing is deleted — flip this to bring it back; if it
 * stays unused, the page and this switch go together. The switch closes every
 * way in at once: the sidebar entry, the ⌘K search results and every
 * dispatcher name that would otherwise link there (`DispatcherPageLink`) —
 * the routes themselves stay live for anyone holding a URL.
 */
export const DISPATCHER_PAGE_ENABLED = false;

/**
 * Builds that talk to a development backend: `pnpm dev`, and the dev stand —
 * its `NEXT_PUBLIC_BASE_URL` is the dev backend, `https://api.dev.rooler.ai/…`
 * since 2026-11-05 (its Railway host `backend-refactor-0988.up.railway.app`
 * before that, `https://dev.rooler.ai/…` before the restructure). Production
 * builds against the production API are the only ones where this is false.
 */
const IS_DEV_BUILD =
  process.env.NODE_ENV !== "production" ||
  /\/\/(dev\.|api\.dev\.|backend-refactor-0988\.up\.railway\.app|localhost|127\.0\.0\.1)/.test(
    process.env.NEXT_PUBLIC_BASE_URL ?? "",
  );

/**
 * Safety › SMS outlook › "Safety record" (`docs/tasks/sms-outlook-carrier-record.md`)
 * runs on `/safety/carriers/mine/sms*`, which is on the dev backend only. On in
 * dev builds, off in production until those routes ship there (the
 * `prod-contract` CI job); while off, the page is today's "Next 12 months"
 * outlook with no tab strip. Flip to `true` once production has the routes.
 */
export const SMS_SAFETY_RECORD_ENABLED = IS_DEV_BUILD;

/**
 * General › SOP library (`/general/sops`, backend handoff 20 — spec Part 3
 * S16): the library, an SOP's Read and History tabs, and the editor on
 * `/general/sops/{uuid}/edit`. The backend is on its dev branch only. On in dev
 * builds, off in production until phases 1–3 are done (audience and
 * acknowledgments, languages, links); while off, the sidebar has no "SOP
 * library" entry and every `/general/sops` route answers 404. Flip to `true`
 * once production has the routes.
 */
export const SOP_LIBRARY_ENABLED = IS_DEV_BUILD;
