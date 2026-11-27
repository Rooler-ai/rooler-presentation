import { z } from "zod";

import type {
  DepartmentCreate,
  DepartmentDetailRead,
  DepartmentRead,
  DepartmentUpdate,
} from "./types";

/**
 * Scalar create/edit form for a department. `role_uuids` carries the role set so
 * edit can drop roles (PATCH replaces the set when provided). There's no
 * roles-list endpoint yet, so roles can only be removed — not added — on edit.
 */
/** The backend's own sentence (handoff 19) — the client check says the same thing. */
export const DELEGATE_IS_MANAGER_MESSAGE =
  "The delegate is the person the manager hands work to: pick someone other than the manager.";

export const departmentFormSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(255),
    description: z.string().optional().default(""),
    is_active: z.boolean().default(true),
    role_uuids: z.array(z.string()).default([]),
    // Members to add/remove directly. UI-only for now — not yet sent on
    // create/update; wired into the request mappers once the API lands.
    include_user_uuids: z.array(z.string()).default([]),
    exclude_user_uuids: z.array(z.string()).default([]),
    expose_email: z.boolean().default(true),
    expose_phone: z.boolean().default(true),
    expose_timezone: z.boolean().default(true),
    expose_work_schedule: z.boolean().default(true),
    /** User uuid; `""` = no manager. */
    manager_user_uuid: z.string().default(""),
    /** User uuid; `""` = no delegate. Never the manager. */
    delegate_user_uuid: z.string().default(""),
    /** Task routing: off = the department's tasks wait in its queue. */
    auto_assign: z.boolean().default(true),
  })
  .superRefine((values, ctx) => {
    if (values.delegate_user_uuid && values.delegate_user_uuid === values.manager_user_uuid) {
      ctx.addIssue({
        code: "custom",
        path: ["delegate_user_uuid"],
        message: DELEGATE_IS_MANAGER_MESSAGE,
      });
    }
  });

export type DepartmentFormValues = z.infer<typeof departmentFormSchema>;

/**
 * The member-visibility toggles, shared between the form/detail drawers (switch
 * fields) and the table "Visible Fields" column (compact badge labels). One
 * source of truth — keep `name` aligned with the schema keys above.
 */
export const VISIBILITY_FIELDS = [
  { name: "expose_email", label: "Show Email", badge: "Email" },
  { name: "expose_phone", label: "Show Phone Number", badge: "Phone" },
  { name: "expose_timezone", label: "Show Timezone", badge: "Timezone" },
  { name: "expose_work_schedule", label: "Show Work Schedule", badge: "Work Schedule" },
] as const satisfies ReadonlyArray<{
  name: keyof DepartmentFormValues;
  label: string;
  badge: string;
}>;

export function departmentToFormValues(
  department: DepartmentRead | DepartmentDetailRead | null,
): DepartmentFormValues {
  // include/excluded members only exist on the detail response.
  const detail = department && "included_members" in department ? department : null;
  return {
    name: department?.name ?? "",
    description: department?.description ?? "",
    is_active: department?.is_active ?? true,
    role_uuids: (department?.roles ?? []).map((r) => r.uuid),
    include_user_uuids: (detail?.included_members ?? []).map((m) => m.uuid),
    exclude_user_uuids: (detail?.excluded_members ?? []).map((m) => m.uuid),
    expose_email: department?.expose_email ?? true,
    expose_phone: department?.expose_phone ?? true,
    expose_timezone: department?.expose_timezone ?? true,
    expose_work_schedule: department?.expose_work_schedule ?? true,
    manager_user_uuid: department?.manager?.uuid ?? "",
    delegate_user_uuid: department?.delegate?.uuid ?? "",
    auto_assign: department?.auto_assign ?? true,
  };
}

/**
 * Whether `uuid` is a member under the form's membership rule: a holder of one
 * of the selected roles or directly included, and not excluded.
 */
export function isMemberUnderForm(
  uuid: string,
  values: Pick<DepartmentFormValues, "include_user_uuids" | "exclude_user_uuids">,
  roleHolderUuids: ReadonlySet<string>,
): boolean {
  if (values.exclude_user_uuids.includes(uuid)) return false;
  return roleHolderUuids.has(uuid) || values.include_user_uuids.includes(uuid);
}

/**
 * The manager and the delegate must be members of the department (handoff 19,
 * a 400 otherwise). A NEWLY picked person (differs from `initial`, what the
 * form opened with) who is not one under the form's roles / includes /
 * excludes is added to `include_user_uuids` — and taken off
 * `exclude_user_uuids` — in the same request. An unchanged post is left alone:
 * the holders list is capped, and pinning a role holder as an include would
 * keep them in the department after they lose the role; if a membership edit
 * leaves them outside, the backend's 400 says so. `roleHolderUuids` is the set
 * of holders of the SELECTED roles (empty when no role is selected).
 */
export function withPostsAsMembers(
  values: DepartmentFormValues,
  roleHolderUuids: ReadonlySet<string>,
  initial: Pick<DepartmentFormValues, "manager_user_uuid" | "delegate_user_uuid">,
): DepartmentFormValues {
  const picked = [
    values.manager_user_uuid !== initial.manager_user_uuid ? values.manager_user_uuid : "",
    values.delegate_user_uuid !== initial.delegate_user_uuid ? values.delegate_user_uuid : "",
  ];
  const posts = picked.filter((uuid) => uuid && !isMemberUnderForm(uuid, values, roleHolderUuids));
  if (posts.length === 0) return values;
  const added = new Set(posts);
  return {
    ...values,
    include_user_uuids: [
      ...values.include_user_uuids,
      ...posts.filter((uuid) => !values.include_user_uuids.includes(uuid)),
    ],
    exclude_user_uuids: values.exclude_user_uuids.filter((uuid) => !added.has(uuid)),
  };
}

/**
 * One post on PATCH: omitted when unchanged, `null` when cleared, else the uuid.
 * Exported for the team lead, which follows the same rule.
 */
export function postPatch(next: string, initial: string): string | null | undefined {
  if (next === initial) return undefined;
  return next || null;
}

/**
 * Which post a backend 400 is about (handoff 19 — every sentence opens with
 * "The manager" / "The delegate"), so it can sit under that field.
 */
export function postFieldOfError(
  message: string,
): "manager_user_uuid" | "delegate_user_uuid" | null {
  if (message.startsWith("The manager ")) return "manager_user_uuid";
  if (message.startsWith("The delegate ")) return "delegate_user_uuid";
  return null;
}

export function departmentFormValuesToCreate(values: DepartmentFormValues): DepartmentCreate {
  return {
    name: values.name.trim(),
    description: values.description ? values.description : null,
    is_active: values.is_active,
    role_uuids: values.role_uuids,
    include_user_uuids: values.include_user_uuids,
    exclude_user_uuids: values.exclude_user_uuids,
    expose_email: values.expose_email,
    expose_phone: values.expose_phone,
    expose_timezone: values.expose_timezone,
    expose_work_schedule: values.expose_work_schedule,
    auto_assign: values.auto_assign,
    ...(values.manager_user_uuid ? { manager_user_uuid: values.manager_user_uuid } : {}),
    ...(values.delegate_user_uuid ? { delegate_user_uuid: values.delegate_user_uuid } : {}),
  };
}

/**
 * `initial` is what the form opened with: a post is sent only when it changed
 * (`null` clears it), so an untouched manager never trips the membership check.
 */
export function departmentFormValuesToUpdate(
  values: DepartmentFormValues,
  initial: Pick<DepartmentFormValues, "manager_user_uuid" | "delegate_user_uuid">,
): DepartmentUpdate {
  const manager = postPatch(values.manager_user_uuid, initial.manager_user_uuid);
  const delegate = postPatch(values.delegate_user_uuid, initial.delegate_user_uuid);
  return {
    name: values.name.trim(),
    description: values.description ? values.description : null,
    is_active: values.is_active,
    role_uuids: values.role_uuids,
    include_user_uuids: values.include_user_uuids,
    exclude_user_uuids: values.exclude_user_uuids,
    expose_email: values.expose_email,
    expose_phone: values.expose_phone,
    expose_timezone: values.expose_timezone,
    expose_work_schedule: values.expose_work_schedule,
    auto_assign: values.auto_assign,
    ...(manager !== undefined ? { manager_user_uuid: manager } : {}),
    ...(delegate !== undefined ? { delegate_user_uuid: delegate } : {}),
  };
}
