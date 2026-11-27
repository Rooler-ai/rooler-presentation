/**
 * The rail's "Documents" checklist (Figma 5343:94890): six slots of the
 * driver qualification file, in the design's order and under its short names
 * — the grid's own titles ("Clearinghouse pre-employment query result") don't
 * fit the rail. Each row is the slot of that `doc_type` on the case's grid.
 */
export const RAIL_DOCUMENT_SLOTS = [
  { docType: "cdl_front", label: "CDL Front" },
  { docType: "cdl_back", label: "CDL Back" },
  { docType: "medical_card", label: "Medical Card" },
  { docType: "clearinghouse_query", label: "FMCSA Clearinghouse" },
  { docType: "drug_test_result", label: "Pre-hire Drug Test" },
  { docType: "psp_report", label: "PSP Report" },
] as const;
