/**
 * The assistant's two connected-app tools (Google Calendar, QuickBooks, Notion… —
 * the person's and the company's active integrations). `run_connected_app_tool`
 * names its app and action in `args.tool`: `google-calendar__list-events` — the part
 * before `__` is the integration id (the connection's `nango_provider_config_key`, and
 * what the "+" menu's connector switches turn off), the part after is the action.
 */
export const SEARCH_CONNECTED_APPS_TOOL = "search_connected_apps";
export const RUN_CONNECTED_APP_TOOL = "run_connected_app_tool";

/** Brand spellings a hyphen split cannot guess. */
const APP_NAMES: Record<string, string> = {
  quickbooks: "QuickBooks",
  ringcentral: "RingCentral",
  "google-calendar": "Google Calendar",
  "google-sheets": "Google Sheets",
  "google-drive": "Google Drive",
  "google-mail": "Gmail",
  outlook: "Outlook",
  zoom: "Zoom",
  notion: "Notion",
  linear: "Linear",
  slack: "Slack",
  hubspot: "HubSpot",
};

const words = (slug: string) => slug.replace(/[_-]+/g, " ").trim();

/** `google-calendar` → "Google Calendar"; a known brand keeps its spelling. */
export function connectedAppName(integrationId: string): string {
  if (Object.hasOwn(APP_NAMES, integrationId)) return APP_NAMES[integrationId] as string;
  return words(integrationId).replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** `run_connected_app_tool`'s app and action, or null for any other call or a bad payload. */
export function parseConnectedAppCall(
  tool: string,
  args: unknown,
): { integrationId: string; app: string; action: string } | null {
  if (tool !== RUN_CONNECTED_APP_TOOL || !args || typeof args !== "object") return null;
  const target = (args as Record<string, unknown>).tool;
  if (typeof target !== "string") return null;
  const split = target.indexOf("__");
  if (split <= 0) return null;
  const integrationId = target.slice(0, split);
  const action = words(target.slice(split + 2));
  return {
    integrationId,
    app: connectedAppName(integrationId),
    action: action ? `${action.charAt(0).toUpperCase()}${action.slice(1)}` : "",
  };
}

/** A tool card's title: "Google Calendar · List events" for an app call, the tool name otherwise. */
export function toolCardName(tool: string, args: unknown): string {
  const call = parseConnectedAppCall(tool, args);
  if (!call) return tool;
  return call.action ? `${call.app} · ${call.action}` : call.app;
}
