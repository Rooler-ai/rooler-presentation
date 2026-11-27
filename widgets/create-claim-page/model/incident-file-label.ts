import { formatLongDate } from "@/entities/safety/lib/dates";
import type { IncidentFileListRow } from "@/shared/api/generated/models";

const FILE_KIND_LABEL: Record<string, string> = {
  cargo: "Cargo file",
  injury: "Injury file",
  other: "Incident file",
};

/** "Cargo file · IN-000012 · Load L-1001 claim · Nov 3, 2026" — the picker's line for a non-crash file. */
export const incidentFileLabel = (
  file: Pick<IncidentFileListRow, "kind" | "file_number" | "title" | "occurred_at">,
): string =>
  [
    FILE_KIND_LABEL[file.kind] ?? "Incident file",
    file.file_number,
    file.title,
    file.occurred_at ? formatLongDate(file.occurred_at.slice(0, 10)) : null,
  ]
    .filter((part) => part && part !== "—")
    .join(" · ");
