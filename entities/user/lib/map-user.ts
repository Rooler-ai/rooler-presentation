import type { User, UserSummary } from "@/shared/api/types";

/**
 * The context's user → the full `User` the screens read. `first_name` /
 * `last_name` / `avatar_url` come as they are (the context carries the
 * avatar since backend 34d46696; `null` = none, same as absent), `full_name`
 * is derived from the parts. One-way: the context is never written back
 * from a `User`.
 */
export const meSummaryToUser = (u: UserSummary): User => {
  const first = u.first_name ?? "";
  const last = u.last_name ?? "";
  return {
    id: 0,
    uuid: u.uuid,
    email: u.email,
    is_active: true,
    is_superuser: false,
    is_verified: true,
    first_name: first,
    last_name: last,
    phone: "",
    full_name: `${first} ${last}`.trim(),
    ...(u.avatar_url ? { avatar_url: u.avatar_url } : {}),
  };
};
