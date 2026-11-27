import { PERMISSIONS, type Permission } from "@/shared/rbac";
import { toIsoDate } from "@/shared/lib/format";

/**
 * The starter prompts of the new-thread screen (Figma 4661:89893: one row of four
 * text chips), chosen for the person's role. The catalogue is documented for
 * humans in `docs/guides/ai-chat-starters.md` — keep the two in step.
 *
 * Each starter names the permission it needs: a chip is never offered for data
 * the person cannot see (a custom role with no `load:read` gets no load chips).
 * A role lists its four in the order they show; a role that is not listed (a
 * tenant's custom `org-…` role) gets the first four of `STARTER_FALLBACK_ORDER`
 * its permissions allow, so nobody sees an empty row.
 */
export interface ChatStarter {
  /** Stable key — what the role lists and the docs refer to. */
  id: string;
  /** What the chip says. */
  label: string;
  /** What is actually sent — more specific than the label, so the agent answers the chip. */
  prompt: string;
  /** The read permission the answer needs; the chip is hidden without it. */
  permission: Permission;
}

/** How many chips a person sees. */
export const STARTERS_SHOWN = 4;

const P = PERMISSIONS;

/**
 * Every starter there is. A role picks from here; nothing shows that is not here.
 *
 * Each prompt names the tool or chart that answers it (the agent's `run_analytics_chart`
 * keys, `get_company_overview`, …) and stays within one to three calls. The agent has no
 * tool that lists loads, stops, trucks or positions for a date, so a prompt must never
 * ask for one — "today's pickups" sent it through 50–60 per-driver calls and still no
 * answer (2026-10-10). Check the tool list before adding a prompt: ask the agent to
 * list its tools and charts without calling any.
 */
export const CHAT_STARTER_POOL = {
  // ── Dispatch ──────────────────────────────────────────────────────────────
  dispatch_today: {
    label: "Today's dispatch picture",
    prompt:
      "Today is {today}. Give me today's dispatch picture from the dispatch_analytics_summary and shipment_pipeline_upcoming charts: scheduled pickups and deliveries today and tomorrow, loads by status, and coverage gaps. Use only those two charts — do not look loads or drivers up one by one.",
    permission: P.LOAD_READ,
  },
  pipeline_week: {
    label: "Upcoming pickups & deliveries",
    prompt:
      "Today is {today}. Using the shipment_pipeline_upcoming chart, list the scheduled pickups and deliveries per day for the next 7 days and point out the heavy days. One chart call.",
    permission: P.LOAD_READ,
  },
  loads_by_status: {
    label: "Loads by status",
    prompt:
      "Today is {today}. Show the current load mix by status (load_status_distribution for this month, date_basis pickup) and the loads funnel (dispatch_operations_loads). Two chart calls, then a short read-out.",
    permission: P.LOAD_READ,
  },
  drivers_available: {
    label: "Available drivers",
    prompt:
      "List the drivers who are available right now (list_available_drivers, status available) with their phone numbers. One tool call, no per-driver look-ups.",
    permission: P.DRIVER_READ,
  },
  load_lookup: {
    label: "Look up a load",
    prompt:
      "I'll give you a load number — show its status, rate, commodity, broker and stops (get_load_details), then tell me what has to happen next on it.",
    permission: P.LOAD_READ,
  },
  route_estimate: {
    label: "Estimate a route",
    prompt:
      "Today is {today}. I'll name an origin and a destination — estimate the driving distance and ETA (get_route_estimate), then say what rate the trip would need to match our recent rate per mile (daily_rpm_gross_trend, date_basis pickup, last 30 days).",
    permission: P.LOAD_READ,
  },
  coverage_gaps: {
    label: "Why trucks sat idle",
    prompt:
      "Using dispatch_analytics_utilization_gap_reasons for this month, what were the top reasons driver-days went uncovered, and what would close the biggest gap?",
    permission: P.LOAD_READ,
  },
  // ── Money ─────────────────────────────────────────────────────────────────
  finances_30d: {
    label: "Analyze my finances",
    prompt:
      "Today is {today}. Analyze my company's finances for the last 30 days: get_company_overview (period last_30_days) and the company_operating_pnl_summary chart — revenue, expenses and margin, in plain words.",
    permission: P.ANALYTICS_READ,
  },
  expenses_month: {
    label: "Track expenses",
    prompt:
      "Today is {today}. Break down this month's expenses by category from company_operating_pnl_summary and maintenance_cost_by_truck; flag the biggest line and anything unassigned to a truck (unassigned_expenses).",
    permission: P.LEDGER_READ,
  },
  invoices_overdue: {
    label: "Review invoices",
    prompt:
      "Review open invoices with the ar_invoice_aging chart: how much is past due in each bucket, which customers owe the most (customer_revenue_share for context), and what to chase first.",
    permission: P.AR_BATCH_READ,
  },
  cash_week: {
    label: "Cash coming in",
    prompt:
      "Today is {today}. Using ar_invoices_upcoming and ar_collections_daily, what cash is expected in the next 14 days by due date, and how does it compare with what was collected in the last 14?",
    permission: P.AR_BATCH_READ,
  },
  payroll_period: {
    label: "Driver pay this period",
    prompt:
      "Today is {today}. Using driver_pnl_summary and reserve_by_driver for this pay period, show each driver's settlement P&L and broker pay vs driver pay, and point out the outliers.",
    permission: P.AP_PAYROLL_READ,
  },
  fuel_spend: {
    label: "Fuel spend",
    prompt:
      "Today is {today}. Break down fuel spend for this month: company_fuel_spend_daily for the trend and fuel_by_state for where it was bought; point out the outliers.",
    permission: P.FUEL_TRANSACTION_READ,
  },
  // ── Fleet & safety ────────────────────────────────────────────────────────
  fleet_week: {
    label: "Fleet performance",
    prompt:
      "Today is {today}. How is the fleet doing this week? Use fleet_utilization_by_truck (truck_scope active) and fleet_truck_pnl: idle vs driving time, fuel waste, per-truck profit, and what dropped against last week.",
    permission: P.ANALYTICS_READ,
  },
  maintenance_spend: {
    label: "Maintenance by truck",
    prompt:
      "Today is {today}. Using maintenance_cost_by_truck for this quarter, which trucks cost the most in work orders, and which of them look like a replacement case?",
    permission: P.MAINTENANCE_READ,
  },
  safety_costs: {
    label: "Safety costs",
    prompt:
      "Today is {today}. Using safety_cost_by_month for the last 6 months, how have claims and inspection costs moved, and which month stands out and why?",
    permission: P.CLAIM_READ,
  },
  truck_lookup: {
    label: "Check a truck",
    prompt:
      "Today is {today}. I'll name a truck — give me its headline numbers for the last 30 days (get_vehicle_overview) and its miles per day (truck_daily_miles).",
    permission: P.TRUCK_READ,
  },
  driver_lookup: {
    label: "Check a driver",
    prompt:
      "Today is {today}. I'll name a driver — give me their headline numbers for the last 30 days (get_driver_overview) and their weekly earnings against the company's (driver_weekly_earnings).",
    permission: P.DRIVER_READ,
  },
  // ── Company ───────────────────────────────────────────────────────────────
  insights: {
    label: "Business insights",
    prompt:
      "Today is {today}. Give me the key business insights from the last 30 days: get_company_overview, company_profitability_trend (date_basis delivery) and top_customers_by_revenue_detail — three calls, then the three things I should act on.",
    permission: P.ANALYTICS_READ,
  },
  recruiting_calls: {
    label: "Recruiting calls",
    prompt:
      "How is recruiting going? Use recruiter_call_frequency and recruiter_call_score_summary: calls per recruiter, candidates reached, call quality, and who needs attention.",
    permission: P.CANDIDATE_READ,
  },
  knowledge: {
    label: "Ask the knowledge base",
    prompt:
      "I'll ask a question — answer it from the company knowledge base (search_knowledge) and say which document the answer came from.",
    permission: P.AI_KNOWLEDGE_READ,
  },
  email_search: {
    label: "Find an email",
    prompt:
      "I'll describe an email — find it in my inbox (search_emails), summarize what it asks, and say whether it needs a reply.",
    permission: P.EMAIL_READ,
  },
} as const satisfies Record<string, Omit<ChatStarter, "id">>;

export type ChatStarterId = keyof typeof CHAT_STARTER_POOL;

/**
 * The four chips of each seeded system role, in the order they show. Chosen for
 * what that person asks first on a normal day; a chip whose permission the role
 * lacks is skipped and the row is topped up from `STARTER_FALLBACK_ORDER`.
 *
 * Keyed by the backend seed's `role.slug` (`scripts/create_roles_permissions.py`,
 * `slug = name`; one role per organization since `/auth/me/context`) rather than
 * the rbac `ROLES` constant, so a rename there cannot silently send everyone to
 * the fallback row — the test pins the slugs. The driver has no chips (no web app).
 */
export const CHAT_STARTERS_BY_ROLE = {
  admin: ["dispatch_today", "finances_30d", "invoices_overdue", "drivers_available"],
  manager: ["fleet_week", "dispatch_today", "coverage_gaps", "recruiting_calls"],
  owner_operator: ["finances_30d", "insights", "fleet_week", "cash_week"],
  dispatcher: ["dispatch_today", "pipeline_week", "drivers_available", "load_lookup"],
  safety_personnel: ["safety_costs", "maintenance_spend", "truck_lookup", "driver_lookup"],
  updater: ["loads_by_status", "drivers_available", "load_lookup", "route_estimate"],
  accountant: ["finances_30d", "invoices_overdue", "cash_week", "payroll_period"],
} satisfies Record<string, ChatStarterId[]>;

/** A seeded role slug with chips of its own. */
export type StarterRole = keyof typeof CHAT_STARTERS_BY_ROLE;

/**
 * For a role with no list of its own (a tenant's custom role) and to top up a
 * role whose permissions cut its list short: the most generally useful first,
 * each shown only when its permission is granted.
 */
export const STARTER_FALLBACK_ORDER: ChatStarterId[] = [
  "dispatch_today",
  "finances_30d",
  "invoices_overdue",
  "drivers_available",
  "insights",
  "load_lookup",
  "fleet_week",
  "loads_by_status",
  "pipeline_week",
  "cash_week",
  "expenses_month",
  "fuel_spend",
  "payroll_period",
  "maintenance_spend",
  "safety_costs",
  "truck_lookup",
  "driver_lookup",
  "coverage_gaps",
  "recruiting_calls",
  "route_estimate",
  "knowledge",
  "email_search",
];

const isStarterRole = (role: string): role is StarterRole =>
  Object.hasOwn(CHAT_STARTERS_BY_ROLE, role);

/** `{today}` in a prompt becomes the date, so the agent does not spend calls finding it out. */
const starter = (id: ChatStarterId, today: string): ChatStarter => ({
  id,
  ...CHAT_STARTER_POOL[id],
  prompt: CHAT_STARTER_POOL[id].prompt.replaceAll("{today}", today),
});

/**
 * The chips for one person: the role's own four, minus any their permissions
 * do not allow, topped up from the fallback order — never more than
 * `STARTERS_SHOWN`, never a duplicate. `permissions` `undefined` (auth not
 * resolved yet) hides nothing, so the row does not reshuffle once it resolves
 * for the common case of a system role with its full set. `today` (ISO date) fills the
 * prompts' `{today}` — the agent otherwise spends a call or two working the date out.
 */
export function pickChatStarters(
  role: string | null | undefined,
  permissions: readonly string[] | undefined,
  today: string = toIsoDate(new Date()),
): ChatStarter[] {
  const allowed = (id: ChatStarterId) =>
    permissions === undefined || permissions.includes(CHAT_STARTER_POOL[id].permission);
  const own = role && isStarterRole(role) ? CHAT_STARTERS_BY_ROLE[role] : [];
  const picked: ChatStarterId[] = [];
  for (const id of [...own, ...STARTER_FALLBACK_ORDER]) {
    if (picked.length === STARTERS_SHOWN) break;
    if (!picked.includes(id) && allowed(id)) picked.push(id);
  }
  return picked.map((id) => starter(id, today));
}
