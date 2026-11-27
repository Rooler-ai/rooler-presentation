import { isAxiosError } from "axios";

import type { CitationFromViolation, CitationRead } from "@/shared/api/generated/models";
import { ApiError } from "@/shared/lib/errors";

/** The ticket already written for a violation, as the row shows it. */
export interface ViolationTicket {
  uuid: string;
  /** The ticket number (`citation_number`). */
  number: string;
}

/**
 * An inspection's tickets by the violation they were written with
 * (`CitationRead.violation_uuid`); tickets entered without a violation are
 * left out. `GET /safety/citations?filters={"inspection.uuid":…}` feeds it.
 */
export const ticketsByViolation = (
  citations: ReadonlyArray<Pick<CitationRead, "uuid" | "citation_number" | "violation_uuid">>,
): Map<string, ViolationTicket> => {
  const out = new Map<string, ViolationTicket>();
  for (const citation of citations) {
    if (citation.violation_uuid && !out.has(citation.violation_uuid)) {
      out.set(citation.violation_uuid, {
        uuid: citation.uuid,
        number: citation.citation_number ?? "",
      });
    }
  }
  return out;
};

/**
 * The 409 `POST /safety/citations/from-violation` answers when the violation
 * already has its ticket: `{detail: {message, citation_uuid}}`. The existing
 * ticket's uuid, or `null` for any other error.
 */
export const existingTicketUuidOf = (error: unknown): string | null => {
  const source = error instanceof ApiError ? error.originalError : error;
  if (!isAxiosError(source) || source.response?.status !== 409) return null;
  const detail = (source.response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail !== "object" || detail === null || Array.isArray(detail)) return null;
  const uuid = (detail as Record<string, unknown>).citation_uuid;
  return typeof uuid === "string" && uuid ? uuid : null;
};

export interface ViolationTicketFormValues {
  citationNumber: string;
  amount: string;
  responseDueOn: string;
  speedOverMph: string;
}

/**
 * The form → `CitationFromViolation`: blanks left out (the backend takes the
 * violation's number when none is typed; it answers 422 when the violation
 * has none either).
 */
export const violationTicketBody = (
  violationUuid: string,
  values: ViolationTicketFormValues,
): CitationFromViolation => {
  const body: CitationFromViolation = { violation_uuid: violationUuid };
  const number = values.citationNumber.trim();
  if (number) body.citation_number = number;
  const amount = values.amount.trim();
  if (amount) body.amount = amount;
  if (values.responseDueOn) body.response_due_on = values.responseDueOn;
  const speed = values.speedOverMph.trim();
  if (speed) body.speed_over_mph = Number(speed);
  return body;
};
