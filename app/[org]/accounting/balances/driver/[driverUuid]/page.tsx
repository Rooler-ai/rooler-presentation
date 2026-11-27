"use client";

import { Suspense, useCallback } from "react";
import { useParams, useSearchParams } from "next/navigation";

import { DriverBalancesByDriverView } from "@/features/accounting/ap";
import { useScopedRouter } from "@/shared/ui";

function DriverBalancesByDriverContent() {
  const router = useScopedRouter();
  const searchParams = useSearchParams();
  const { driverUuid } = useParams<{ driverUuid: string }>();

  const goToList = useCallback(() => {
    // `from` restores the exact landing state (`?tab=…`) the user navigated
    // here from; only same-page query strings are accepted.
    const from = searchParams.get("from");
    const suffix = from && from.startsWith("?") ? from : "";
    router.push(`/accounting/balances${suffix}`);
  }, [router, searchParams]);

  return <DriverBalancesByDriverView driverUuid={driverUuid} onBack={goToList} />;
}

export default function DriverBalancesByDriverPage() {
  return (
    <Suspense fallback={null}>
      <DriverBalancesByDriverContent />
    </Suspense>
  );
}
