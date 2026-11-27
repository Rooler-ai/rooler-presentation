import type { DispatcherRead } from "@/shared/api/generated/models";

/** A company the member can dispatch for — one of the SELECTED companies (the backend filters). */
export interface DispatcherCompany {
  uuid: string;
  name: string;
}

/**
 * One row of the dispatchers table — the member projection, flattened out of
 * the nested `user` / `role` blocks. `id` is the member's USER uuid: the same
 * value loads, drivers and the live board carry as `dispatcher.uuid`.
 */
export interface DispatcherRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  /** The one organization role's display name; `""` when the member has none. */
  roleName: string;
  roleSlug: string | null;
  /** Membership status, WorkOS-mirrored (`active` / `pending` / `inactive`), lowercased by the badge. */
  status: string;
  isOnline: boolean;
  companies: DispatcherCompany[];
  isActive: boolean;
}

/**
 * Display name: the backend's own `full_name`, then the user's names, then the
 * email, then the uuid — never empty, so a row always has a click target.
 */
export function dispatcherDisplayName(dispatcher: DispatcherRead): string {
  const fromUser = [dispatcher.user.first_name, dispatcher.user.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  return dispatcher.full_name?.trim() || fromUser || dispatcher.user.email || dispatcher.uuid;
}

export function mapApiDispatcherToRow(dispatcher: DispatcherRead): DispatcherRow {
  return {
    id: dispatcher.uuid,
    name: dispatcherDisplayName(dispatcher),
    email: dispatcher.user.email ?? "",
    phone: dispatcher.user.phone ?? "",
    roleName: dispatcher.role?.name ?? "",
    roleSlug: dispatcher.role?.slug ?? null,
    status: dispatcher.status,
    isOnline: dispatcher.is_online ?? false,
    companies: (dispatcher.companies ?? []).map((c) => ({ uuid: c.uuid, name: c.name })),
    isActive: dispatcher.is_active,
  };
}
