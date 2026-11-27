/**
 * The sentence of the simple approval card (Figma 4770:96904): what the agent is about to
 * do, in plain words, then "Do you approve this action?". The backend's own description is
 * a technical line ("Tool execution requires approval Tool: send_email Args: {…}") unless
 * the tool declares an `approval_summary` — that readable sentence arrives as the action's
 * `description` and wins. For the rest, known tools read their arguments here (naming the
 * company when the call carries a `company_uuid`); anything else says the tool's name in
 * words.
 */
import { PENDING_ACTION_FALLBACK_DESCRIPTION } from "./describe-pending-actions";

export const APPROVAL_QUESTION = "Do you approve this action?";

type Args = Record<string, unknown>;

const text = (args: Args, ...keys: string[]): string | undefined => {
  for (const key of keys) {
    const value = args[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return undefined;
};

const count = (args: Args, ...keys: string[]): number | undefined => {
  for (const key of keys) {
    const value = args[key];
    if (Array.isArray(value)) return value.length;
  }
  return undefined;
};

const quoted = (value: string | undefined, before: string) => (value ? `${before} "${value}"` : "");

const asArgs = (args: unknown): Args =>
  args && typeof args === "object" && !Array.isArray(args) ? (args as Args) : {};

const flag = (args: Args, key: string): boolean => args[key] === true;

/** " from Dallas to Houston" / " from Dallas" / "" — a lane in words. */
const lane = (args: Args): string => {
  const from = text(args, "origin", "pickup", "pickup_city", "pickup_location", "from");
  const to = text(args, "destination", "delivery", "delivery_city", "delivery_location", "to");
  return `${from ? ` from ${from}` : ""}${to ? ` to ${to}` : ""}`;
};

const forWhom = (value: string | undefined) => (value ? ` for ${value}` : "");

/**
 * The §2.19 create tools that take an optional `company_uuid`: under several
 * selected companies with none given, the agent asks which company after the
 * approval and the user approves a second time.
 */
export const COMPANY_WRITE_TOOLS: ReadonlySet<string> = new Set([
  "create_load",
  "add_gross_board_entry",
  "create_claim",
  "create_inspection",
  "create_general_issue",
  "create_board_task",
  "save_contact",
  "add_vehicle",
  "create_work_order_from_invoice",
  "manage_pti_schedule",
  "save_inventory_asset",
]);

/**
 * What each gated tool is about to do, from its arguments. The argument names
 * try the likely spellings in turn — the backend's own `approval_summary`
 * (the action's `description`) wins whenever it sends one, so these are the
 * fallback for the tools that declare none.
 */
const PHRASES: Record<string, (args: Args) => string> = {
  send_email: (args) => {
    const to = text(args, "to", "recipient", "email");
    return `send an email${to ? ` to ${to}` : ""}${quoted(text(args, "subject"), " with the subject")}`;
  },
  place_call: (args) => {
    const to = text(args, "to_number", "to", "phone", "phone_number", "number", "driver_name");
    return `place a call${to ? ` to ${to}` : ""}`;
  },
  place_batch_calls: (args) => {
    const calls = count(args, "to_numbers", "calls", "phone_numbers", "numbers", "recipients");
    return calls ? `place ${calls} calls` : "place a batch of calls";
  },
  create_voice_assistant: (args) =>
    `create a voice assistant${quoted(text(args, "name", "title"), "")}`,
  create_load: (args) => {
    const number = text(args, "load_number", "reference_number", "number");
    const broker = text(args, "broker_name", "broker", "customer_name", "customer");
    return `create a load${number ? ` ${number}` : ""}${forWhom(broker)}${lane(args)}`;
  },
  add_gross_board_entry: (args) =>
    `add a gross board entry${forWhom(text(args, "driver_name", "truck_number", "driver", "truck"))}`,
  create_claim: (args) =>
    `create a claim${quoted(text(args, "title", "claim_number", "description"), "")}`,
  create_inspection: (args) =>
    `create an inspection${forWhom(text(args, "truck_number", "trailer_number", "driver_name"))}`,
  create_general_issue: (args) =>
    `create an issue${quoted(text(args, "title", "name", "summary"), "")}`,
  create_board_task: (args) => `create a task${quoted(text(args, "title", "name"), "")}`,
  save_contact: (args) => `save the contact${quoted(text(args, "name", "full_name", "email"), "")}`,
  add_vehicle: (args) => {
    const kind = text(args, "vehicle_type", "kind", "type")?.toLowerCase();
    const noun = kind === "trailer" ? "trailer" : kind === "truck" ? "truck" : "vehicle";
    const number = text(args, "unit_number", "truck_number", "trailer_number", "number");
    return `add a ${noun}${number ? ` ${number}` : ""}${flag(args, "in_pool") ? " into the pool" : ""}`;
  },
  create_work_order_from_invoice: (args) =>
    `create a work order from the invoice${quoted(text(args, "invoice_number", "file_name"), "")}`,
  manage_pti_schedule: (args) => {
    const action = text(args, "action", "operation")?.toLowerCase();
    const verb = action === "delete" ? "delete" : action === "create" ? "create" : "update";
    return `${verb} a PTI schedule${quoted(text(args, "name", "template_name"), "")}`;
  },
  save_inventory_asset: (args) =>
    `save an inventory asset${quoted(text(args, "name", "title", "serial_number"), "")}`,
};

/** The Telegram send tools (`telegram:send`, the caller's own account) — matched by prefix. */
const telegramPhrase = (tool: string, args: Args): string | undefined => {
  if (!tool.startsWith("send_telegram")) return undefined;
  const to = text(args, "driver_name", "chat_title", "recipient", "to", "username");
  const what = tool.includes("file") || tool.includes("document") ? "a file" : "a message";
  return `send ${what} on Telegram${to ? ` to ${to}` : ""}`;
};

/** Resolves a `company_uuid` argument to the company's name (the accessible companies). */
export type CompanyNameOf = (uuid: string) => string | undefined;

/** " in Alpha Freight" when the call names its company and the name is known. */
const inCompany = (args: Args, companyNameOf: CompanyNameOf | undefined): string => {
  const uuid = text(args, "company_uuid");
  const name = uuid ? companyNameOf?.(uuid)?.trim() : undefined;
  return name ? ` in ${name}` : "";
};

/**
 * Whether approving this call will be followed by a second card: a §2.19
 * create tool with no `company_uuid` while several companies are selected
 * (the agent then asks which one). A pool vehicle needs no company.
 */
export function needsCompanyChoice(tool: string, args: unknown, singleCompany: boolean): boolean {
  if (singleCompany || !COMPANY_WRITE_TOOLS.has(tool)) return false;
  const record = asArgs(args);
  return !text(record, "company_uuid") && !flag(record, "in_pool");
}

const readableName = (tool: string) => tool.replace(/[_-]+/g, " ").trim().toLowerCase();

/** The approval card's sentence for one paused call. */
export function approvalPhrase(
  tool: string,
  args: unknown,
  description?: string,
  companyNameOf?: CompanyNameOf,
): string {
  if (description && description !== PENDING_ACTION_FALLBACK_DESCRIPTION) {
    return description;
  }
  const record = asArgs(args);
  const known = Object.hasOwn(PHRASES, tool)
    ? (PHRASES[tool] as (args: Args) => string)(record)
    : telegramPhrase(tool, record);
  const phrase = known ?? (readableName(tool) ? `run "${readableName(tool)}"` : "run a tool");
  const company = known ? inCompany(record, companyNameOf) : "";
  return `Rooler wants to ${phrase}${company}. ${APPROVAL_QUESTION}`;
}
