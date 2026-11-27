import { Suspense } from "react";

import { EntityDetailPanels } from "@/widgets/entity-detail-panels";
import { ArReceivableTabs } from "./_components/ar-receivable-tabs";

export default function AccountsReceivablePage() {
  return (
    <>
      <Suspense fallback={null}>
        <ArReceivableTabs />
      </Suspense>
      <EntityDetailPanels />
    </>
  );
}
