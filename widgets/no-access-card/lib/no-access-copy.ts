/** Why the session has nothing to open: no organization behind it, or no company in its organization. */
export type NoAccessReason = "organization" | "company";

export interface NoAccessCopy {
  title: string;
  body: string;
  /** Shown above the org switcher when the user has another organization to go to. */
  switchHint: string;
  footer: string;
}

const FOOTER = "If you believe this is a mistake, contact your administrator or Rooler support.";

/**
 * The card's words per reason. `organization` is a session the backend
 * rejected outright (401 / 403 from `/auth/me/context`): there is no
 * organization name to show. `company` is an active member with no company
 * granted; the organization is known and named when the caller has it.
 */
export const noAccessCopy = (
  reason: NoAccessReason,
  organizationName?: string | null,
): NoAccessCopy => {
  if (reason === "organization") {
    return {
      title: "No organization access",
      body: "Your account is not an active member of an organization in Rooler, or the organization it signed in with no longer exists.",
      switchHint: "Belong to another organization? Switch to it here.",
      footer: FOOTER,
    };
  }
  const where = organizationName ? organizationName : "this organization";
  return {
    title: "No company access",
    body: `You don't have access to any company in ${where} yet. An administrator has to grant you at least one company before you can use Rooler.`,
    switchHint: "Work in another organization too? Switch to it here.",
    footer: FOOTER,
  };
};
