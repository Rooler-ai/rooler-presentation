/**
 * The line a user sees while the agent runs a tool — a short phrase in plain words
 * instead of the tool's card (the cards are debug mode). Known tools read like a
 * person describing what they are doing; any other tool falls back to its name made
 * readable (`get_fuel_prices` → "Get fuel prices…").
 *
 * The keys are the backend's tool names as they appear in `ai.tool_call` / saved
 * `tool_calls` (collected from dev conversations, 2026-09-29). A new tool works
 * without an entry; add one when its fallback reads badly.
 */
import { parseConnectedAppCall } from "./connected-app-tool";

const PHRASES: Record<string, string> = {
  // Connected apps (Google Calendar, QuickBooks…) — the run tool names its app, below
  search_connected_apps: "Checking your connected apps…",
  // Company data
  get_company_overview: "Looking at company stats…",
  get_driver_overview: "Checking the driver…",
  list_available_drivers: "Checking available drivers…",
  get_load_details: "Opening the load…",
  list_analytics_charts: "Looking through analytics…",
  run_analytics_chart: "Crunching the numbers…",
  search_knowledge: "Searching the knowledge base…",
  search_web: "Searching the web…",
  search_places: "Looking up the place…",
  // Email and calls
  search_emails: "Searching emails…",
  send_email: "Preparing the email…",
  place_call: "Placing a call…",
  place_batch_calls: "Placing the calls…",
  list_placed_calls: "Checking recent calls…",
  get_call_transcript: "Reading the call transcript…",
  create_voice_assistant: "Setting up a voice assistant…",
  // Records the agent creates (doc 12 §2.19 write tools — they wait for approval)
  create_load: "Creating the load…",
  add_gross_board_entry: "Adding to the gross board…",
  create_claim: "Creating the claim…",
  create_inspection: "Creating the inspection…",
  create_general_issue: "Creating the issue…",
  create_board_task: "Creating the task…",
  save_contact: "Saving the contact…",
  add_vehicle: "Adding the vehicle…",
  create_work_order_from_invoice: "Creating the work order…",
  manage_pti_schedule: "Updating the PTI schedule…",
  save_inventory_asset: "Saving the inventory asset…",
  // The agent's own work: sub-agents, planning and its scratch files
  task: "Working on part of the task…",
  write_todos: "Planning the steps…",
  ls: "Going through the details…",
  glob: "Going through the details…",
  grep: "Going through the details…",
  read_file: "Going through the details…",
  write_file: "Writing things down…",
  edit_file: "Writing things down…",
  // Building a generated view (the shadcn registry server)
  get_project_registries: "Designing the view…",
  list_items_in_registries: "Designing the view…",
  search_items_in_registries: "Designing the view…",
  view_items_in_registries: "Designing the view…",
  get_item_examples_from_registries: "Designing the view…",
  get_add_command_for_items: "Designing the view…",
  get_audit_checklist: "Designing the view…",
  render_ui: "Building the view…",
};

/** Between tools, while the model decides what to do next. */
export const THINKING_PHRASE = "Thinking…";

/** While a tool runs and its card already names it (the cards are on). */
export const CALLING_TOOLS_PHRASE = "Calling tools…";

/** The Telegram send tools (`telegram:send`) share one line, matched by prefix. */
const TELEGRAM_SEND_PHRASE = "Sending on Telegram…";

export function toolStatusPhrase(tool: string, args?: unknown): string {
  const appCall = parseConnectedAppCall(tool, args);
  if (appCall) return `Using ${appCall.app}…`;
  if (Object.hasOwn(PHRASES, tool)) return PHRASES[tool] as string;
  if (tool.startsWith("send_telegram")) return TELEGRAM_SEND_PHRASE;
  const words = tool.replace(/[_-]+/g, " ").trim();
  return words ? `${words.charAt(0).toUpperCase()}${words.slice(1)}…` : THINKING_PHRASE;
}
