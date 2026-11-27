/**
 * Thin wrappers over the generated departments client — one adapter file to fix
 * if the backend relocates the tag on a regen.
 */
import {
  departmentsCompanyMembersQueryConfig,
  departmentsCreateCompanyDepartment,
  departmentsDeleteCompanyDepartment,
  departmentsDepartmentsQueryConfig,
  departmentsGetCompanyDepartment,
  departmentsListCompanyDepartments,
  departmentsListCompanyMemberDirectory,
  departmentsListDepartmentMembers,
  departmentsUpdateCompanyDepartment,
} from "@/shared/api/generated/departments/departments";
import {
  taskRoutingListTaskRoutes,
  taskRoutingSetTaskRoute,
} from "@/shared/api/generated/task-routing/task-routing";

import type {
  DepartmentCreate,
  DepartmentUpdate,
  DepartmentsListCompanyDepartmentsParams,
  DepartmentsListCompanyMemberDirectoryParams,
  TaskRouteWrite,
} from "../model/types";

export const departmentsApi = {
  list: (params: DepartmentsListCompanyDepartmentsParams) =>
    departmentsListCompanyDepartments(params),
  get: (uuid: string) => departmentsGetCompanyDepartment(uuid),
  create: (data: DepartmentCreate) => departmentsCreateCompanyDepartment(data),
  update: (uuid: string, data: DepartmentUpdate) => departmentsUpdateCompanyDepartment(uuid, data),
  remove: (uuid: string) => departmentsDeleteCompanyDepartment(uuid),
  members: (uuid: string) => departmentsListDepartmentMembers(uuid),
  /** Filter/sort/search schema for the list — drives the Query Filter UI. */
  queryConfig: () => departmentsDepartmentsQueryConfig(),
  /** Flat directory of all company members, annotated with their departments. */
  memberDirectory: (params: DepartmentsListCompanyMemberDirectoryParams) =>
    departmentsListCompanyMemberDirectory(params),
  /** Filter/sort/search schema for the member directory. */
  memberDirectoryQueryConfig: () => departmentsCompanyMembersQueryConfig(),
  /** Which departments do each area's automatic tasks, in order (handoff 24). */
  taskRoutes: () => taskRoutingListTaskRoutes(),
  /** Set one area's departments in order; `[]` goes back to the derived default. */
  setTaskRoute: (area: string, data: TaskRouteWrite) => taskRoutingSetTaskRoute(area, data),
};
