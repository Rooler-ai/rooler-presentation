"use client";

import { useMemo } from "react";
import { useProvidersQuery } from "@/features/integrations";

/** Integration key (`provider_key`) → its logo and name, from the integrations catalogue. */
export function useProviderLogos() {
  const providers = useProvidersQuery();
  return useMemo(
    () =>
      new Map(
        (providers.data ?? []).map((provider) => [
          provider.key,
          { logoUrl: provider.logo_url ?? null, name: provider.display_name },
        ]),
      ),
    [providers.data],
  );
}
