/**
 * New ticket page — the Auto / Manual create flow behind Safety › Tickets ›
 * "New ticket" (`/safety/tickets/new`). Auto reads the ticket's photos for a
 * driver and opens the form filled for review; Manual is the whole form.
 *
 * A widget, not a feature: it composes `features/safety-tickets` with the
 * Safety document-read step (`entities/safety`) and the create-page chrome.
 */
export { CreateTicketPage } from "./ui/create-ticket-page";
