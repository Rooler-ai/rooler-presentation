/**
 * A compensation is raised from a source record and collected by payroll.
 * The route shape is identical per source (`/{source}/{uuid}/compensations`)
 * — only the generated client module differs, see `api/compensations.ts`.
 */
export type CompensationSource = "work_order" | "inspection" | "claim" | "citation";
