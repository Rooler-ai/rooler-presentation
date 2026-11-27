/**
 * Thin wrappers over the generated `departments` client for entity-level reads.
 * Mutation endpoints stay in `features/departments` where the CRUD UI lives.
 */
import { departmentsListCompanyDepartments } from "@/shared/api/generated/departments/departments";

import type { DepartmentsListCompanyDepartmentsParams } from "@/shared/api/generated/models/departmentsListCompanyDepartmentsParams";

export const departmentEntityApi = {
  list: (params: DepartmentsListCompanyDepartmentsParams) =>
    departmentsListCompanyDepartments(params),
};
