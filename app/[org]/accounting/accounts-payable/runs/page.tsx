import { Suspense } from "react";

import { EntityDetailPanels } from "@/widgets/entity-detail-panels";

import { ApPayableTabs } from "../_components/ap-payable-tabs";

export default function AccountsPayablePage() {
  return (
    <Suspense fallback={null}>
      <ApPayableTabs />
      {/* Driver "Open" in the Statements table opens a URL-driven detail drawer. */}
      <EntityDetailPanels />
    </Suspense>
  );
}
