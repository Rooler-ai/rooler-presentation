import type { ProviderRead } from "../api/integrations-requests";

/** How a provider is connected — `auth.connect.method` on the catalog row. */
export type ConnectMethod = "credentials_form" | "nango_session" | "external_flow";

/**
 * A module whose own flow connects an `external_flow` provider. `telegram` logs
 * the user's own account in (phone → code); `telegram-bot` links them to the
 * Rooler bot (a t.me link) — two different modules, never one flow.
 */
export type ExternalFlow = "email" | "telegram" | "telegram-bot";

/**
 * Openers for `external_flow` providers, keyed by the flow `auth.connect.path`
 * points at. The route page mounts each module's dialog and passes its opener
 * (FSD forbids this feature importing another feature's UI).
 */
export type ExternalFlowOpeners = Partial<Record<ExternalFlow, (provider: ProviderRead) => void>>;

type WithConnect = Pick<ProviderRead, "auth">;

/** Guarded at runtime: a catalog row from an older deploy may lack `auth.connect`. */
const connectOf = (provider: WithConnect) =>
  (provider.auth as Partial<ProviderRead["auth"]> | undefined)?.connect;

const METHODS: ReadonlySet<string> = new Set<ConnectMethod>([
  "credentials_form",
  "nango_session",
  "external_flow",
]);

/**
 * The provider's connect method. Always this — never inferred from
 * `auth.config_schema` being empty or from `backend`. Null for a method this build
 * doesn't know yet.
 */
export const connectMethodOf = (provider: WithConnect): ConnectMethod | null => {
  const method = connectOf(provider)?.method;
  return method && METHODS.has(method) ? (method as ConnectMethod) : null;
};

/**
 * Which module flow an entry endpoint belongs to
 * (`…/connections/email/auth-url`, `…/connections/telegram/start`,
 * `…/telegram-bot/link-token`). The same paths show up on a provider's
 * `auth.connect` and on a connection's `reconnect` action. Each check matches a
 * whole path segment, so the bot's `/telegram-bot/` never reads as the account's
 * `/telegram/`, nor the other way round.
 */
export const externalFlowOfPath = (path: string): ExternalFlow | null => {
  if (path.includes("/connections/email/")) return "email";
  if (path.includes("/connections/telegram/")) return "telegram";
  if (path.includes("/telegram-bot/")) return "telegram-bot";
  return null;
};

/** Which module flow an `external_flow` provider opens. */
export const externalFlowOf = (provider: WithConnect): ExternalFlow | null =>
  externalFlowOfPath(connectOf(provider)?.path ?? "");

/** The opener for an `external_flow` provider, when the page supplied one. */
export const externalOpenerFor = (
  provider: ProviderRead,
  openers: ExternalFlowOpeners | undefined,
): ((provider: ProviderRead) => void) | null => {
  if (connectMethodOf(provider) !== "external_flow") return null;
  const flow = externalFlowOf(provider);
  return (flow && openers?.[flow]) || null;
};
