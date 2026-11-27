"use client";

import { useMemo } from "react";

import {
  useContactsListQuery,
  type ContactsListParams,
} from "@entities/contact";

import { buildFactorEmailContactOptions } from "./ar-post-via-email-recipient-options";

export const buildArFactorEmailContactsParams = (
  factorUuid: string,
): ContactsListParams => ({
  kind: "org",
  owner_type: "company_factors",
  owner_uuid: factorUuid,
});

/** Org email contacts for a batch's factor (loaded when the email form mounts). */
export function useArFactorEmailContactsQuery(
  factorUuid: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const params = factorUuid ? buildArFactorEmailContactsParams(factorUuid) : null;
  const enabled =
    Boolean(factorUuid) && (options?.enabled !== false);

  const query = useContactsListQuery(params, { enabled });

  const contactOptions = useMemo(
    () => buildFactorEmailContactOptions((query.data?.items ?? []) as unknown as Parameters<typeof buildFactorEmailContactOptions>[0]),
    [query.data?.items],
  );

  return { ...query, contactOptions };
}
