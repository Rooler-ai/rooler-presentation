"use client";

import type { EsignFormDetail } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib";
import { IconInfoCircle } from "@/shared/ui/icons";

import { useEsignFormPdfQuery } from "../hooks/use-esign-form";
import { EsignPdfFrame } from "./esign-pdf-frame";

/**
 * An official IRS form (W-4, W-9: `source: "irs"`, `editable: false`) — its
 * PDF, read-only. Rooler switches it to each new IRS revision itself.
 */
export function EsignIrsFormView({ form }: { form: EsignFormDetail }) {
  const pdf = useEsignFormPdfQuery(form.uuid);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
      <p className="flex items-start gap-2 rounded-lg bg-surface-secondary px-3 py-2 text-sm text-label-secondary">
        <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
        IRS forms aren&apos;t editable. This is the official form: the driver&apos;s name and
        address come filled in and the driver can correct them; the rest is the driver&apos;s to
        fill. Rooler switches to each new revision.
      </p>
      <EsignPdfFrame
        title={form.name}
        blob={pdf.data}
        isLoading={pdf.isLoading}
        error={pdf.isError ? getApiErrorMessage(pdf.error, "Couldn't load the form.") : null}
        className="min-h-[60vh]"
      />
    </div>
  );
}
