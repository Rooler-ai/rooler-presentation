"use client";

import type { EsignFormDetail } from "@/shared/api/generated/models";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useEsignFormFieldsQuery } from "../hooks/use-esign-form";
import { EsignDocumentShell, EsignDocumentTitle } from "./esign-document-shell";
import { EsignFormEditor } from "./esign-form-editor";

/**
 * The typed editor once the Insert menu's fields are in: the chips take their
 * names and colours from them when the editor is created. If the list fails the
 * editor still opens (chips fall back to the key's prefix, Insert is empty).
 */
export function EsignTypedFormPage({
  form,
  canEdit,
  backHref,
}: {
  form: EsignFormDetail;
  canEdit: boolean;
  backHref: string;
}) {
  const fields = useEsignFormFieldsQuery();
  if (fields.isPending && fields.fetchStatus !== "idle") {
    return (
      <EsignDocumentShell
        backHref={backHref}
        heading={<EsignDocumentTitle>{form.name}</EsignDocumentTitle>}
      >
        <div className="flex flex-1 flex-col gap-3 p-6">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </EsignDocumentShell>
    );
  }
  return (
    <EsignFormEditor form={form} fields={fields.data ?? []} canEdit={canEdit} backHref={backHref} />
  );
}
