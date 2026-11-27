import type { ConnectionRead } from "@/shared/api/generated/models";

/**
 * Whose provider ACCOUNT a fuel-card call goes through: `company_uuid` names
 * the company, whose own active connection for the network wins, else the
 * organization's. Several / all selected → no company → the organization's.
 * Pure, for tests; `connections` is whatever the connections list returned.
 */
export const describeIssuingAccount = (
  connections: readonly ConnectionRead[] | undefined,
  network: string,
  company: { uuid: string; name?: string | null } | null,
): string => {
  if (!company) return "the organization's account";
  const own = connections?.some(
    (connection) =>
      connection.provider_key === network &&
      connection.status === "active" &&
      connection.company?.uuid?.toLowerCase() === company.uuid.toLowerCase(),
  );
  const name = company.name?.trim();
  if (own) return name ? `${name}'s own account` : "the company's own account";
  return name
    ? `the organization's account (${name} has no ${network.toUpperCase()} connection of its own)`
    : "the organization's account";
};
