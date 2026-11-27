/**
 * Connections entity — public API.
 * Live status of a company's external network connections (Nango + in-house),
 * e.g. whether a fuel network like Relay is actually reachable for provisioning.
 */
export { useConnectionsQuery } from "./hooks";
export { findActiveConnection } from "./lib";
export type { ConnectionRead, ConnectionListResponse } from "./model";
