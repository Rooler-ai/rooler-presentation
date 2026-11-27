/**
 * The legal-hold 409 matcher lives in `@/shared/lib` (`kept-record.ts`) beside
 * the retention one, so file deletes outside safety read it too.
 */
export { isLegalHoldConflict } from "@/shared/lib";
