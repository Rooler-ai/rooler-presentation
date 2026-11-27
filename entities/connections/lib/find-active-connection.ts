import type { ConnectionRead } from "@/shared/api/generated/models";

/** The connection for `providerKey` if it's live — `undefined` if disconnected or never connected. */
export function findActiveConnection(
  connections: ConnectionRead[] | undefined,
  providerKey: string,
): ConnectionRead | undefined {
  return connections?.find(
    (connection) => connection.provider_key === providerKey && connection.status === "active",
  );
}
