import { ConsentHow, type CaseCreate } from "@/shared/api/generated/models";
import type { CreateCandidateFormValues } from "@/shared/schemas";

/**
 * Form values → `POST /hr/hiring-cases` payload (`CaseCreate`). Empty strings
 * are dropped so the backend reads them as absent rather than as a literal
 * "". A checked consent box is always recorded as `spoken` — the form has no
 * separate control for it, matching the 2026-11-06 design (a spoken "yes" on
 * the phone or in person; the backend's own "Reply YES" text upgrades it to
 * written when the driver answers).
 */
export function createCandidateFormValuesToRequest(values: CreateCandidateFormValues): CaseCreate {
  const email = values.email.trim();
  const note = values.note.trim();

  return {
    first_name: values.firstName.trim(),
    last_name: values.lastName.trim(),
    phone: values.phone,
    position: values.position,
    ...(email ? { email } : {}),
    ...(values.cdlClass ? { cdl_class: values.cdlClass as CaseCreate["cdl_class"] } : {}),
    ...(values.yearsDriving
      ? { years_driving: values.yearsDriving as CaseCreate["years_driving"] }
      : {}),
    ...(values.homeZip ? { home_zip: values.homeZip.trim() } : {}),
    ...(values.recruiterUserUuid ? { recruiter_user_uuid: values.recruiterUserUuid } : {}),
    ...(values.sourceUuid ? { source_uuid: values.sourceUuid } : {}),
    ...(note ? { note } : {}),
    ...(values.consentGiven ? { consent: { how: ConsentHow.spoken } } : {}),
    send_link: values.sendLink,
  };
}
