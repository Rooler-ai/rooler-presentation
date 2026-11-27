import type { ArBatchPostViaEmailBody } from "@/shared/api/generated/models";
import type { EmailGrant } from "@/entities/email";
import type { ArPostViaEmailFormValues } from "@/shared/schemas";

const toRecipients = (emails: string[]) =>
  emails
    .map((email) => email.trim())
    .filter(Boolean)
    .map((email) => ({ email }));

export const arPostViaEmailFormValuesToRequest = (
  values: ArPostViaEmailFormValues,
  _activeGrants: EmailGrant[],
): ArBatchPostViaEmailBody => {
  const cc = toRecipients(values.cc);

  return {
    grant_uuid: values.grantUuid,
    to: toRecipients(values.to),
    cc: cc.length > 0 ? cc : undefined,
    subject: values.subject,
    body: values.body,
  };
};
