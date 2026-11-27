/**
 * The phase-4 calls (backend handoff 25): the live values an SOP can show
 * (`GET /core/sop-tokens`) and an SOP's recurring duties
 * (`GET` / `PUT …/duties`), thin over the generated client. No UI, no toasts.
 */
import type { DutyRead, DutyWrite, SopToken } from "@/shared/api/generated/models";
import {
  sopLibraryListDuties,
  sopLibraryListSopTokens,
  sopLibrarySetDuties,
} from "@/shared/api/generated/sop-library/sop-library";

export const sopPhase4Api = {
  /** Every live value with its label, section and today's value in each selected company. */
  tokens: (): Promise<SopToken[]> => sopLibraryListSopTokens(),
  /** The SOP's duties, in order, with `schedule` in words, `next_on`, `last_opened_on`. */
  duties: (sopUuid: string): Promise<DutyRead[]> => sopLibraryListDuties(sopUuid),
  /**
   * `PUT …/duties` — the whole list in order: a row with a `uuid` keeps that
   * duty, one without is new, one left out is removed. Answers the list. 409
   * once the SOP is retired; 422 for a schedule field missing or out of range.
   */
  setDuties: (sopUuid: string, duties: DutyWrite[]): Promise<DutyRead[]> =>
    sopLibrarySetDuties(sopUuid, { duties }),
};
