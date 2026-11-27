import { Check, X } from "lucide-react";

import type { EdiPartnerCapabilityRead } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";

import { TRANSACTION_TYPE_LABELS } from "../../model/status-labels";
import { RelationshipStatusBadge } from "./relationship-status-badge";

export interface PartnerCapabilitiesTableProps {
  capabilities: EdiPartnerCapabilityRead[];
}

const Flag = ({ value }: { value: boolean | undefined }) =>
  value ? (
    <Check className="h-4 w-4 text-emerald-600" aria-label="Yes" />
  ) : (
    <X className="h-4 w-4 text-label-tertiary" aria-label="No" />
  );

/**
 * One row per (transaction type, direction) — readiness is per document, not
 * per partner. `can_send_test`/`can_send_live` are read directly, never
 * recomputed from `relationship_status`: the gate is the (status, stream)
 * pair, and getting it wrong produces a send Orderful rejects.
 */
export function PartnerCapabilitiesTable({ capabilities }: PartnerCapabilitiesTableProps) {
  if (!capabilities.length) {
    return (
      <p className="text-sm text-label-secondary">No relationships synced yet for this partner.</p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-sm">
        <thead className="bg-surface-secondary text-xs text-label-tertiary">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Document</th>
            <th className="px-3 py-2 text-left font-medium">Direction</th>
            <th className="px-3 py-2 text-left font-medium">Relationship</th>
            <th className="px-3 py-2 text-center font-medium">Test</th>
            <th className="px-3 py-2 text-center font-medium">Live</th>
            <th className="px-3 py-2 text-left font-medium">Auto-send</th>
            <th className="px-3 py-2 text-left font-medium">Channel</th>
            <th className="px-3 py-2 text-left font-medium">Synced</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {capabilities.map((capability) => (
            <tr key={capability.uuid}>
              <td className="px-3 py-2 font-medium text-label">
                {TRANSACTION_TYPE_LABELS[capability.transaction_type]}
              </td>
              <td className="px-3 py-2 capitalize text-label-secondary">{capability.direction}</td>
              <td className="px-3 py-2">
                <RelationshipStatusBadge status={capability.relationship_status} />
              </td>
              <td className="px-3 py-2 text-center">
                <Flag value={capability.can_send_test} />
              </td>
              <td className="px-3 py-2 text-center">
                <Flag value={capability.can_send_live} />
              </td>
              <td className="px-3 py-2">
                <Flag value={capability.auto_send} />
              </td>
              <td className="px-3 py-2 text-label-secondary">{capability.channel_type ?? "—"}</td>
              <td className="px-3 py-2 text-label-tertiary">
                {capability.synced_at ? formatDateTime(capability.synced_at) : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
