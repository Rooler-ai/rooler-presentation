import type { TaskRead } from "@/shared/api/generated/models";

/**
 * `TaskRead.type_details` — each type's own payload, a plain dict whose shape
 * varies by type (compliance: `{item_id, item_uuid, rule_key, group, blocking,
 * actions}`; document: `{owner_type, owner_uuid, slot_key, file_uuid}`).
 */
const details = (task: Pick<TaskRead, "type_details">): Record<string, unknown> =>
  task.type_details && typeof task.type_details === "object" ? task.type_details : {};

/**
 * An open compliance card that keeps the driver off the road (`blocking`, or
 * its check sits in the `block` group) — drawn as "Can't drive" so it reads
 * apart from a routine reminder. Done cards never say so.
 */
export function taskBlocksDriving(
  task: Pick<TaskRead, "type" | "type_details" | "state_category">,
): boolean {
  if (task.type !== "compliance" || task.state_category === "done") return false;
  const { blocking, group } = details(task);
  return blocking === true || group === "block";
}
