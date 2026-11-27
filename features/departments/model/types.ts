/**
 * Type seam for Departments. UI imports from here, never from `generated/`
 * directly (adapter boundary — see architecture ADRs).
 */
import type {
  AppCoreSchemasDepartmentDepartmentRef as MemberDepartmentRef,
  CompanyMemberRead,
  DepartmentCreate,
  DepartmentDetailRead,
  DepartmentMemberRead,
  DepartmentMemberRef,
  DepartmentRead,
  AppCoreSchemasDepartmentDepartmentRef as DepartmentRef,
  DepartmentUpdate,
  DepartmentsListCompanyDepartmentsParams,
  DepartmentsListCompanyMemberDirectoryParams,
  PageCompanyMemberRead,
  PageDepartmentRead,
  RoleRef,
  RouteDepartment,
  TaskRouteRead,
  TaskRouteWrite,
  WorkSchedule,
} from "@/shared/api/generated/models";

export type {
  CompanyMemberRead,
  DepartmentCreate,
  DepartmentDetailRead,
  DepartmentMemberRead,
  DepartmentMemberRef,
  DepartmentRead,
  DepartmentRef,
  DepartmentUpdate,
  DepartmentsListCompanyDepartmentsParams,
  DepartmentsListCompanyMemberDirectoryParams,
  MemberDepartmentRef,
  PageCompanyMemberRead,
  PageDepartmentRead,
  RoleRef,
  RouteDepartment,
  TaskRouteRead,
  TaskRouteWrite,
  WorkSchedule,
};
