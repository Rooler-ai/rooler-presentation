import { EsignPackagesTab } from "@/features/esign-packages";

import { SubmittedViewSwitch } from "./_components/submitted-view-switch";

/** E-sign › Submitted › Packages — under the section chrome (`layout.tsx`); `error.tsx` is its fallback. */
export default function EsignPackagesPage() {
  return <EsignPackagesTab toolbarStart={<SubmittedViewSwitch />} />;
}
