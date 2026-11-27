import { DOCUMENT_READ_TIMEOUT_MS } from "@/entities/safety";
import type { CitationExtractRead } from "@/shared/api/generated/models";
import { safetyTicketsExtractCitation } from "@/shared/api/generated/safety-tickets/safety-tickets";
import { CITATION_CREATE_FORM_DEFAULTS, type CitationCreateFormValues } from "@/shared/schemas";

import { filledFieldCount, ticketDraftToFormPatch } from "./ticket-draft";

/** `POST /safety/citations/extract` — 1–6 photos or PDFs of the ticket, read for one driver. */
export const readTicketPhotos = (files: File[], driverUuid: string) =>
  safetyTicketsExtractCitation(
    { files, driver_uuid: driverUuid },
    { timeout: DOCUMENT_READ_TIMEOUT_MS },
  );

/** The files a read stored on the driver (`useSafetyDocumentRead` tracks them until the save). */
export const ticketFilesOf = (read: CitationExtractRead): readonly string[] =>
  read.ticket_file_uuids ?? [];

export interface TicketReadDefaults {
  /** The New ticket form's starting values: the read's fields over the blanks. */
  values: CitationCreateFormValues;
  /** How many fields the ticket filled — the summary line. */
  filled: number;
}

/**
 * The read → the New ticket form's defaults on the Auto tab's review step:
 * the company and driver the files were read for, then what the ticket
 * shows (`ticketDraftToFormPatch`: the first stored upload becomes the
 * ticket photo, the court time is read on the court zone's clock).
 */
export function ticketReadToDefaults(
  read: CitationExtractRead,
  { companyUuid, driverUuid }: { companyUuid: string; driverUuid: string },
): TicketReadDefaults {
  const base: CitationCreateFormValues = {
    ...CITATION_CREATE_FORM_DEFAULTS,
    company_uuid: companyUuid,
    driver_uuid: driverUuid,
  };
  const patch = ticketDraftToFormPatch(read.draft, base, read.ticket_file_uuids ?? [], read);
  return { values: { ...base, ...patch }, filled: filledFieldCount(patch) };
}
