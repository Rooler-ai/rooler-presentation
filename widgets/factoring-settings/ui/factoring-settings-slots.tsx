"use client";

import { useMemo } from "react";

import { CompanyFactorsSection } from "@features/factoring-company-factors";
import { useFactoringProvidersQuery } from "@features/factoring-providers";

/** Company settings → `/company-settings/factoring`. */
export const FactoringFactorsSettingsSlot = () => {
  const providersQuery = useFactoringProvidersQuery();

  const providerOptions = useMemo(
    () =>
      (providersQuery.data?.providers ?? []).map((p) => ({
        uuid: p.uuid,
        label: p.display_name || p.name,
      })),
    [providersQuery.data?.providers],
  );

  return <CompanyFactorsSection providerOptions={providerOptions} />;
};
