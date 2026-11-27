"use client";

import { useMutation } from "@tanstack/react-query";
import { emailAttributesPropagateEmail } from "@/shared/api/generated/email-attributes/email-attributes";
import { companyUuidParams, useSingleCompanyId } from "@/shared/tenancy";

export interface PropagateEmailAttributeVariables {
  attributeUuid: string;
  /**
   * Whose mailboxes to share with — needed only for a thread with NO linked
   * load while several companies are selected (the backend uses the load's
   * company otherwise). Omit for a load-linked thread.
   */
  companyUuid?: string | null;
}

/** "Share with similar threads": propagates an email attribute to matching threads. */
export function usePropagateEmailAttributeMutation() {
  const singleCompanyId = useSingleCompanyId();
  return useMutation({
    mutationFn: ({ attributeUuid, companyUuid }: PropagateEmailAttributeVariables) =>
      emailAttributesPropagateEmail(attributeUuid, companyUuidParams(companyUuid, singleCompanyId)),
  });
}
