/**
 * The driver-contract form schema now lives in `@/shared/schemas` so both the
 * driver-contract form and the HR hire dialog (a different feature) can share
 * one validation + payload source without crossing feature bounds.
 * Re-exported here so this slice's existing relative imports keep working.
 */
export * from "@/shared/schemas/driver-contract-form.schema";
