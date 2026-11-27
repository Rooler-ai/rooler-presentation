import type {
  ClaimsListIncidentFilesState,
  IncidentFileListRow,
} from "@/shared/api/generated/models";

/** `?state=` on Safety › Incident files; no param is Open, as the Tickets and Claims boards. */
export const INCIDENT_FILES_STATE_PARAM = "state";

export const INCIDENT_FILES_STATES: readonly {
  value: ClaimsListIncidentFilesState;
  label: string;
}[] = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
  { value: "all", label: "All" },
];

export const incidentFilesStateFromParam = (
  value: string | null | undefined,
): ClaimsListIncidentFilesState => (value === "closed" || value === "all" ? value : "open");

/** "2 of 3" — the open matters of all the file's claims and disputes. */
export const openMattersText = (
  row: Pick<IncidentFileListRow, "open_matters_count" | "matters_count">,
): string => `${row.open_matters_count ?? 0} of ${row.matters_count}`;

/** The grid's empty line per state; a search or filter gets its own. */
export const incidentFilesEmptyText = (
  state: ClaimsListIncidentFilesState,
  narrowed: boolean,
): string => {
  if (narrowed) return "No incident files match these filters.";
  switch (state) {
    case "open":
      return "No open incident files.";
    case "closed":
      return "No closed incident files.";
    default:
      return "No incident files yet.";
  }
};
