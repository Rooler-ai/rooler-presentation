/** Record types a user can upload or note as requested (handoff 08, multipart `type`). */
export const RECORD_TYPE_OPTIONS = [
  { value: "police_report", label: "Crash report" },
  { value: "camera_video", label: "Camera video" },
  { value: "scene_photos", label: "Scene photos" },
  { value: "driver_statement", label: "Driver statement" },
  { value: "repair_invoice", label: "Repair invoice" },
  { value: "repair_estimate", label: "Repair estimate" },
  { value: "recovery_demand", label: "Recovery demand" },
  { value: "lawyer_letter", label: "Lawyer’s letter" },
  { value: "preservation_letter", label: "Preservation letter" },
  { value: "lawsuit", label: "Lawsuit" },
  { value: "claim_notice", label: "Claim letter" },
  { value: "bill_of_lading", label: "Bill of lading" },
  { value: "delivery_receipt", label: "Delivery receipt" },
  { value: "medical", label: "Medical record" },
  { value: "other", label: "Other" },
] as const;

/**
 * The records list's groups, in order (FRONTEND-321): each record type sits
 * under one heading; a type not listed here goes under Other.
 */
export const RECORD_GROUPS = [
  {
    key: "police",
    label: "Police or crash report",
    types: ["police_report", "fmcsa_crash_record", "accident_register"],
  },
  { key: "photos", label: "Photos or video", types: ["scene_photos", "camera_video"] },
  { key: "statement", label: "Statement", types: ["driver_statement"] },
  {
    key: "legal",
    label: "Insurer or legal",
    types: ["lawyer_letter", "preservation_letter", "lawsuit", "recovery_demand", "claim_notice"],
  },
  { key: "repair", label: "Repair", types: ["repair_invoice", "repair_estimate"] },
  { key: "medical", label: "Medical", types: ["medical"] },
  { key: "other", label: "Other", types: [] },
] as const;

export type RecordGroupKey = (typeof RECORD_GROUPS)[number]["key"];

/**
 * The file picker's `accept` per type: on a crash file the report takes a PDF
 * or a photo, the scene photos a photo and the video a video (the backend's
 * 422s say the same).
 */
export const recordAccept = (type: string): string | undefined => {
  switch (type) {
    case "police_report":
      return "application/pdf,image/*";
    case "scene_photos":
      return "image/*";
    case "camera_video":
      return "video/*";
    default:
      return undefined;
  }
};
