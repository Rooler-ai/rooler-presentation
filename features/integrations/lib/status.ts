/**
 * Binary-ish state for a connection card. We don't try to reason about sync
 * freshness or last-used timestamps here — the operator only needs to know:
 * is this thing working right now, or does it need attention.
 *
 * Backend statuses: `pending · active · error · disconnected · revoked`.
 */
export type ConnectionState = "connected" | "error" | "pending" | "disconnected" | "unknown";

export interface ConnectionStateMeta {
  label: string;
}

const META: Record<ConnectionState, ConnectionStateMeta> = {
  connected: { label: "Connected" },
  error: { label: "Error" },
  pending: { label: "Pending" },
  // Switched off on purpose (a Telegram account signed out, say) — not a fault.
  disconnected: { label: "Disconnected" },
  unknown: { label: "Unknown" },
};

export const classifyConnectionState = (status: string): ConnectionState => {
  switch (status) {
    case "active":
      return "connected";
    case "error":
    case "revoked":
      return "error";
    case "pending":
      return "pending";
    case "disconnected":
      return "disconnected";
    default:
      return "unknown";
  }
};

export const connectionStateMeta = (state: ConnectionState) => META[state];
