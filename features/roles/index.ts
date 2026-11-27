/**
 * Custom-role management (BAC-260): full-page editor with the permission
 * matrix (create / edit / delete), write mutations over `/auth/rbac/*`.
 * Reads live in `entities/role`.
 */
export { RoleEditorPage, type RoleEditorPageProps } from "./ui/role-editor-page";
export {
  useCreateRoleMutation,
  useUpdateRoleMutation,
  useDeleteRoleMutation,
} from "./hooks/use-role-mutations";
