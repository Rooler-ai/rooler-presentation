/**
 * Departments — org-structure groupings of users (auto-membership by role +
 * custom departments). Import from `@features/departments` only.
 */
export { departmentKeys } from "./api/query-keys";
export {
  useInfiniteDepartmentsQuery,
  type DepartmentsQueryParams,
} from "./hooks/use-departments-query";
export {
  useInfiniteDepartmentMemberDirectoryQuery,
  type DepartmentMemberDirectoryQueryParams,
} from "./hooks/use-department-member-directory-query";
export { useDepartmentDetailQuery } from "./hooks/use-department-detail-query";
// Drained whole-set reads — the org chart needs every row at once, which the
// paginated hooks above deliberately do not give it.
export { useAllDepartmentsQuery } from "./hooks/use-all-departments-query";
export { useAllCompanyMembersQuery } from "./hooks/use-all-company-members-query";
// Department read primitives + selector live at the entity layer so cross-
// feature consumers can use them without an FSD violation; we re-export here
// to keep `features/departments` the single import path for the CRUD feature.
export {
  useDepartmentOptionsQuery,
  type DepartmentOption,
  DepartmentSelector,
  type DepartmentSelectorProps,
  DepartmentMultiSelector,
  type DepartmentMultiSelectorProps,
} from "@/entities/department";
export {
  useCreateDepartmentMutation,
  useUpdateDepartmentMutation,
  useDeleteDepartmentMutation,
} from "./hooks/use-department-mutations";
export { DepartmentsTable, type DepartmentsTableProps } from "./ui/departments-table";
export { DepartmentFormDrawer, type DepartmentFormDrawerProps } from "./ui/department-form-drawer";
export { TaskRoutingCard } from "./ui/task-routing-card";
export {
  DepartmentDetailPageView,
  type DepartmentDetailPageViewProps,
} from "./ui/detail-page/department-detail-page-view";
export { useDepartmentContext, type DepartmentContextValue } from "./ui/department-context";
export type {
  DepartmentRead,
  DepartmentDetailRead,
  DepartmentRef,
  DepartmentMemberRead,
  CompanyMemberRead,
} from "./model/types";
