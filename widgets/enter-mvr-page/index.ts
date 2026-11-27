/**
 * Enter MVR page — the Auto / Manual entry flow behind Safety › Tickets ›
 * "Enter MVR" (`/safety/tickets/mvr`). Auto reads the MVR for a driver and
 * opens the form filled for review; Manual is the whole form. Saving shows
 * what Rooler did with each conviction.
 *
 * A widget, not a feature: it composes `features/safety-mvr-entry` with the
 * Safety document-read step (`entities/safety`) and the create-page chrome.
 */
export { EnterMvrPage } from "./ui/enter-mvr-page";
