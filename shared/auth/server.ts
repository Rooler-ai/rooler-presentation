/**
 * Server-only exports for App Router (RSC / Route Handlers).
 *
 * Важно: не импортировать из клиентских компонентов. `next/headers` доступен
 * только на сервере, поэтому эти утилиты вынесены из `shared/auth/index.ts`.
 */

export { fetchAuthMeServer } from "./fetch-auth-me-server";
export { fetchMyOrganizationsServer } from "./fetch-my-organizations-server";
export { buildRootLayoutAuthDehydratedState } from "./hydrate-auth";
