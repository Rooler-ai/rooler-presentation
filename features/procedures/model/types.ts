/**
 * Type seam for the procedures catalog. UI imports from here, never from
 * `generated/` directly (keeps the adapter boundary — see architecture ADRs).
 */
import type {
  ProcedureCategoryCreate,
  ProcedureCategoryRead,
  ProcedureCategoryUpdate,
  ProcedureCreate,
  ProcedureRead,
  ProcedureUpdate,
} from "@/shared/api/generated/models";

export type {
  ProcedureCategoryCreate,
  ProcedureCategoryRead,
  ProcedureCategoryUpdate,
  ProcedureCreate,
  ProcedureRead,
  ProcedureUpdate,
};
