"use client";

import { EsignDocumentsBoard } from "@/features/esign-documents";
import { ReportingBoundary } from "@/shared/ui/error-boundary";

import { SubmittedViewSwitch } from "../_components/submitted-view-switch";

/** E-sign › Submitted › Documents — every document of every package, open items first. */
export default function EsignDocumentsPage() {
  return (
    <ReportingBoundary name="esign-documents">
      <EsignDocumentsBoard toolbarStart={<SubmittedViewSwitch />} />
    </ReportingBoundary>
  );
}
