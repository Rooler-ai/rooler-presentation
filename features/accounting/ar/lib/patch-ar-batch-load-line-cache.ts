import type {
  ArInvoiceDetailRead,
  PageArInvoiceRead,
  ArInvoiceRead,
} from "@/shared/api/generated/models";

export const patchArBatchLoadInListResponse = (
  old: PageArInvoiceRead | undefined,
  loadUuid: string,
  updated: ArInvoiceRead,
): PageArInvoiceRead | undefined => {
  if (!old) return old;
  return {
    ...old,
    items: (old.items ?? []).map((item) =>
      item.load.uuid === loadUuid ? { ...item, ...updated } : item,
    ),
  };
};

export const patchArBatchLoadDetailCache = (
  old: ArInvoiceDetailRead | undefined,
  updated: ArInvoiceRead,
): ArInvoiceDetailRead | undefined => {
  if (!old) return old;
  return { ...old, ...updated };
};
