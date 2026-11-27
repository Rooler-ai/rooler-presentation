/**
 * The backend's access decisions for `/auth/me/context` (doc 12 §1.1): 401
 * "Organization not found" / "Token has no organisation scope", 403 "You are
 * not an active member of this organization". Anything else — 5xx, a network
 * failure (`undefined`) — is an outage and belongs on the error path (F004).
 *
 * Pure, so the root landing and the org layout read the same rule: the
 * landing renders the No Access card for it, the layout redirects to the
 * landing (a rejected session has no organization slug, so no `/{org}` URL can
 * serve it, and `/` is global — no re-entry into the layout, no loop).
 */
export const isAccessDecision = (status: number | undefined): boolean =>
  status === 401 || status === 403;
