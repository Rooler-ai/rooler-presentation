import type { SopLibraryDiffVersionsParams } from "@/shared/api/generated/models";

import type { SopDiffBlock, SopDiffChange, SopVersionBrief } from "../model/types";

/** A diff laid out for reading: each change on its own, each run of unchanged blocks folded into one group. */
export type SopDiffGroup =
  | { kind: "change"; key: string; block: SopDiffBlock }
  | { kind: "same"; key: string; blocks: SopDiffBlock[] };

/**
 * Groups the backend's blocks (already in reading order: the new document's,
 * removed blocks after the one they followed) — consecutive `same` blocks
 * become one foldable group, every other block stays its own entry.
 */
export function groupSopDiffBlocks(blocks: readonly SopDiffBlock[]): SopDiffGroup[] {
  const groups: SopDiffGroup[] = [];
  for (const block of blocks) {
    const last = groups[groups.length - 1];
    if (block.change === "same") {
      if (last?.kind === "same") last.blocks.push(block);
      else groups.push({ kind: "same", key: `same:${block.block_id}`, blocks: [block] });
    } else {
      groups.push({ kind: "change", key: `${block.change}:${block.block_id}`, block });
    }
  }
  return groups;
}

/** How many blocks of each kind — the History tab's summary line. */
export function countSopDiffChanges(
  blocks: readonly SopDiffBlock[],
): Record<SopDiffChange, number> {
  const counts: Record<SopDiffChange, number> = { added: 0, removed: 0, changed: 0, same: 0 };
  for (const block of blocks) counts[block.change] += 1;
  return counts;
}

/**
 * Picking versions to compare: a click toggles one; a third pick drops the
 * earliest pick, so at most two stay chosen (in the order they were picked).
 */
export function toggleSopVersionPick(picked: readonly string[], versionUuid: string): string[] {
  if (picked.includes(versionUuid)) return picked.filter((uuid) => uuid !== versionUuid);
  const next = [...picked, versionUuid];
  return next.length > 2 ? next.slice(next.length - 2) : next;
}

/**
 * The diff request for the picked versions: none → the backend's default
 * (the current version against the one before it); one → that version against
 * the one before it; two → the older (`from_`) against the newer (`to`),
 * whatever order they were picked in.
 */
export function sopDiffParams(
  picked: readonly string[],
  versions: readonly Pick<SopVersionBrief, "uuid" | "number">[],
): SopLibraryDiffVersionsParams {
  const chosen = picked
    .map((uuid) => versions.find((version) => version.uuid === uuid))
    .filter((version): version is Pick<SopVersionBrief, "uuid" | "number"> => Boolean(version));
  if (chosen.length === 0) return {};
  if (chosen.length === 1) return { to: chosen[0]!.uuid };
  const [older, newer] = [...chosen].sort((a, b) => a.number - b.number);
  return { from_: older!.uuid, to: newer!.uuid };
}
