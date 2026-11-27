/**
 * Names of the CLIENT-SIDE channels — the ones a page subscribes to itself
 * through `useChannelSubscription` (the connection token does not carry them).
 * One place, mirroring the backend's channel module, so a rename is one edit.
 * Server-side channels (`…:company-{uuid}`, inboxes) are never built here: the
 * token names them and the event bus parses them.
 */

/** Road alerts of the truck carrying this load. */
export const trackingLoadChannel = (loadUuid: string): string => `tracking:load-${loadUuid}`;

/** Every road alert of this truck. Refused (403 → `denied`) for a pool truck. */
export const trackingTruckChannel = (truckUuid: string): string => `tracking:truck-${truckUuid}`;
