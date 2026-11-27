import { z } from "zod";

/**
 * The columns a reviewer names by hand when the backend can't recognise the report's
 * headers (`422 reconciliation_file_unreadable`, which lists them). Each value is one of
 * those headers; an empty one is left for the backend to detect.
 *
 * The backend needs an amount and at least one reference to match rows by.
 */
export const arReconciliationColumnMappingSchema = z
  .object({
    amount: z.string().min(1, "Pick the column with the amount paid"),
    fee: z.string(),
    invoice_ref: z.string(),
    load_ref: z.string(),
  })
  .refine((values) => Boolean(values.invoice_ref || values.load_ref), {
    message: "Pick the invoice number or the load number column",
    path: ["invoice_ref"],
  });

export type ArReconciliationColumnMappingValues = z.infer<
  typeof arReconciliationColumnMappingSchema
>;

export const AR_RECONCILIATION_COLUMN_MAPPING_DEFAULTS: ArReconciliationColumnMappingValues = {
  amount: "",
  fee: "",
  invoice_ref: "",
  load_ref: "",
};

/** The `column_mapping` form field — only the columns actually picked. */
export const arReconciliationColumnMappingToJson = (
  values: ArReconciliationColumnMappingValues,
): string =>
  JSON.stringify(Object.fromEntries(Object.entries(values).filter(([, column]) => column)));
