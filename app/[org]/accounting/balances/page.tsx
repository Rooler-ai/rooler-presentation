import { Suspense } from "react";

import { BalancesTabs } from "./_components/balances-tabs";

export default function BalancesPage() {
  return (
    <Suspense fallback={null}>
      <BalancesTabs />
    </Suspense>
  );
}
