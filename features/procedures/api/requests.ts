/**
 * Thin wrappers over the generated procedures + procedure-categories clients.
 * One place to adapt if the backend relocates these endpoints on a regen.
 */
import {
  procedureCategoriesCreateProcedureCategory,
  procedureCategoriesDeleteProcedureCategory,
  procedureCategoriesListProcedureCategories,
  procedureCategoriesUpdateProcedureCategory,
} from "@/shared/api/generated/procedure-categories/procedure-categories";
import {
  proceduresCreateCompanyProcedure,
  proceduresDeleteCompanyProcedure,
  proceduresListCompanyProcedures,
  proceduresUpdateCompanyProcedure,
} from "@/shared/api/generated/procedures/procedures";

import type {
  ProcedureCategoryCreate,
  ProcedureCategoryUpdate,
  ProcedureCreate,
  ProcedureUpdate,
} from "../model/types";

export const proceduresApi = {
  listCategories: (includeInactive = true) =>
    procedureCategoriesListProcedureCategories({ include_inactive: includeInactive }),
  createCategory: (data: ProcedureCategoryCreate) =>
    procedureCategoriesCreateProcedureCategory(data),
  updateCategory: (uuid: string, data: ProcedureCategoryUpdate) =>
    procedureCategoriesUpdateProcedureCategory(uuid, data),
  deleteCategory: (uuid: string) => procedureCategoriesDeleteProcedureCategory(uuid),

  listProcedures: (categoryUuid: string | null, includeInactive = true) =>
    proceduresListCompanyProcedures({
      category_uuid: categoryUuid ?? undefined,
      include_inactive: includeInactive,
    }),
  createProcedure: (data: ProcedureCreate) => proceduresCreateCompanyProcedure(data),
  updateProcedure: (uuid: string, data: ProcedureUpdate) =>
    proceduresUpdateCompanyProcedure(uuid, data),
  deleteProcedure: (uuid: string) => proceduresDeleteCompanyProcedure(uuid),
};
