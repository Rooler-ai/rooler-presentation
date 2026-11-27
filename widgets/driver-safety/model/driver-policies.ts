import type { DriverSopRow } from "@/shared/api/generated/models";
import { formatDate, parseServerDateTime } from "@/shared/lib/format";

/** What the driver profile's "Policies" section says about one policy's acknowledgment. */
export type DriverPolicyState = {
  /** `overdue` is the one shown in red. */
  tone: "default" | "overdue";
  text: string;
};

/**
 * `acknowledgment` of a `GET /core/sops/by-driver/{uuid}` row → its line:
 * "Acknowledged on {date}" (with the version when it is not the one in
 * effect — a non-material version keeps the earlier acknowledgment),
 * "Owed, due {date}", "Overdue since {date}" (the due date it passed),
 * "Not asked".
 */
export function driverPolicyState(
  row: Pick<DriverSopRow, "version" | "acknowledgment">,
): DriverPolicyState {
  const ack = row.acknowledgment;
  switch (ack.state) {
    case "acknowledged": {
      const at = parseServerDateTime(ack.acknowledged_at);
      const on = at ? ` on ${formatDate(at.toISOString())}` : "";
      const version =
        ack.version != null && ack.version !== row.version ? ` version ${ack.version}` : "";
      return { tone: "default", text: `Acknowledged${version}${on}` };
    }
    case "owed":
      return {
        tone: "default",
        text: ack.due_on ? `Owed, due ${formatDate(ack.due_on)}` : "Owed",
      };
    case "overdue":
      return {
        tone: "overdue",
        text: ack.due_on ? `Overdue since ${formatDate(ack.due_on)}` : "Overdue",
      };
    default:
      return { tone: "default", text: "Not asked" };
  }
}
