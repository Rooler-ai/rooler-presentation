/**
 * Thin wrappers over the generated SOP acknowledgment calls (phase 2,
 * backend handoff 21): a staff member's own acknowledgment, and the owner's
 * roster, reminders and signed paper copies. No UI, no toasts.
 */
import type { AcknowledgeBody, InPersonAck } from "@/shared/api/generated/models";
import {
  sopLibraryAcknowledgeSop,
  sopLibraryInPersonAck,
  sopLibraryRemindSop,
  sopLibrarySopRoster,
} from "@/shared/api/generated/sop-library/sop-library";

export const sopAckApi = {
  /** `POST …/acknowledge` — the caller acknowledges the version shown; answers the SOP. */
  acknowledge: (sopUuid: string, body: AcknowledgeBody) => sopLibraryAcknowledgeSop(sopUuid, body),
  /** `GET …/acknowledgments` — "{n} of {m}": who acknowledged the version in force, who owes it. */
  roster: (sopUuid: string) => sopLibrarySopRoster(sopUuid),
  /** `POST …/acknowledgments/remind` — a Telegram bot message to everyone who owes it → `{owed, reminded}`. */
  remind: (sopUuid: string) => sopLibraryRemindSop(sopUuid),
  /** `POST …/acknowledgments/in-person` — a signed paper copy (`driver_uuid` or `user_uuid`, the scan's `file_uuid`). */
  inPerson: (sopUuid: string, body: InPersonAck) => sopLibraryInPersonAck(sopUuid, body),
};
