/**
 * Whether a `chat:user-{uuid}` event belongs on the screen. The stream is per
 * USER, so someone with access to several companies receives every company's
 * traffic; the rail shows only the `?company=` selection.
 *
 * - `selectedCompanyUuids === null` (all companies) accepts every event.
 * - An event without `company_uuid` (a server older than BAC-335) is
 *   accepted — the filter must never become a kill switch.
 * - Ids compare case-insensitively: the selection is canonical lower-case,
 *   the event carries whatever the server serialised.
 */
export const isChatEventInSelection = (
  selectedCompanyUuids: readonly string[] | null,
  eventCompanyUuid: string | null | undefined,
): boolean => {
  if (!selectedCompanyUuids || !eventCompanyUuid) return true;
  const id = eventCompanyUuid.toLowerCase();
  return selectedCompanyUuids.some((uuid) => uuid.toLowerCase() === id);
};
