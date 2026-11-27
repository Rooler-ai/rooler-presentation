/**
 * Authentication API Types
 *
 * The aliases the auth cache is typed against, plus the screen-facing `User`.
 * Sign-in, refresh and password flows belong to WorkOS AuthKit, so no
 * hand-written login / token types exist. The bootstrap payload is the
 * generated `MeOrgContextResponse` (`GET /auth/me/context`): one
 * organization, one org-wide role + permissions, the accessible companies.
 */

import type {
  MeCompany,
  MeOrgContextResponse as GeneratedMeOrgContextResponse,
  MeUser,
} from "@/shared/api/generated/models";

/**
 * User object the screens read. Built from the context's `user` by
 * `meSummaryToUser` (`entities/user`): `full_name` is derived from the parts,
 * `avatar_url` comes from the context (absent when the user has none).
 * Role and permissions are organization-wide and live on the context, not on
 * the user — read them through `useMe()` / `shared/rbac`.
 */
export interface User {
  id: number;
  email: string;
  is_active: boolean;
  is_superuser: boolean;
  is_verified: boolean;
  uuid: string;
  first_name: string;
  last_name: string;
  phone: string;
  full_name?: string;
  avatar_url?: string;
}

/**
 * Bootstrap payload from `GET /auth/me/context` — the shape the auth cache
 * (`['auth','me']`) holds as-is. `companies` are the ACCESSIBLE companies,
 * never the selection (that is the URL's, `shared/tenancy`). `organization.slug`
 * is the URL's first segment and `organization.uuid` the first half of every
 * scope key (ADR 0007).
 */
export type MeOrgContextResponse = GeneratedMeOrgContextResponse;

/**
 * One accessible company of the organization (`MeOrgContextResponse.companies[]`):
 * `uuid`, `name`, `slug`, numbers, logo and its resolved `features` block.
 */
export type UserCompany = MeCompany;

/** The context's user: `{uuid, first_name?, last_name?, email}`. */
export type UserSummary = MeUser;
