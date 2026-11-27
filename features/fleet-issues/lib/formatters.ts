/** Pure display formatters for Fleet Issues. Presentation only. */
import { formatDate } from "@/shared/lib/format";

/** ISO date → "Jun 17, 2026" (— when missing/invalid). */
export const formatIssueDate = formatDate;
