/**
 * Department entity — public API for read primitives shared across features.
 * The feature CRUD UI lives in `features/departments`.
 */
export {
  DepartmentSelector,
  DepartmentMultiSelector,
  type DepartmentSelectorProps,
  type DepartmentMultiSelectorProps,
} from "./ui/department-selector";
export {
  useDepartmentOptionsQuery,
  type DepartmentOption,
} from "./hooks/use-department-options-query";
export { DEPARTMENTS_FEATURE_ROOT, departmentEntityKeys } from "./api/query-keys";
