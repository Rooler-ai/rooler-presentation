/**
 * The user-facing changelog — ONE file, newest release first.
 *
 * How it is kept (docs/guides/deploy-and-release.md, "Changelog"):
 * - A release that bumps `version` in apps/web/package.json adds an entry HERE in the
 *   same PR, with that exact version — the test next to this file fails otherwise.
 * - Write for the people using Rooler, not for us: what they can now do, in their words.
 *   No ticket keys, no component names, no "refactor". 3–7 lines per release is plenty;
 *   internal work simply does not get a line.
 * - Small silent deploys (no version bump) add nothing — their changes ride along in the
 *   next release's entry.
 *
 * The page has NO link anywhere in the app yet — it is reached by typing
 * `/{companyId}/changelog`, which is how the team reads it for now. Adding a menu entry
 * is what "launching" it will mean.
 *
 * It is a typed module rather than a loose `.md` on purpose: a markdown file read from
 * disk at runtime is not part of the bundle (it would work locally and come up empty on
 * a deploy), and the shape lets the page badge each line and lets a test pin the version.
 */

export type ChangeKind = "new" | "improved" | "fixed";

export interface ChangelogItem {
  kind: ChangeKind;
  /** One sentence, user language. */
  text: string;
  /** Product area, shown as a quiet tag ("Dispatch", "Fleet", "Accounting"…). */
  area?: string;
}

export interface ChangelogRelease {
  /** Exactly the `version` of apps/web/package.json this release shipped as. */
  version: string;
  /** Release date, `YYYY-MM-DD`. */
  date: string;
  /** Optional one-line headline for a release with a theme. */
  title?: string;
  items: ChangelogItem[];
}

export const CHANGELOG: readonly ChangelogRelease[] = [
  {
    version: "1.2.4",
    date: "2026-11-22",
    title: "Hiring stages, Employees payable, Inventory",
    items: [
      {
        kind: "improved",
        area: "HR",
        text: "Hiring runs on six fixed stages, from Lead to Hired, and the Pipeline settings page is gone: set each stage's time limit by position, say why when you move a candidate back, and reject or mark withdrawn with a fixed list of reasons.",
      },
      {
        kind: "new",
        area: "HR",
        text: "Archived candidates come back: an Archived tab lists them, people who are eligible again wait at the top of the board, and you can re-engage them as a new case, snooze them or stop them coming back. Hiring rules set when that happens and when quiet cases are archived.",
      },
      {
        kind: "new",
        area: "HR",
        text: "Hiring forms has a Quick apply section for the public apply form, which now asks for CDL endorsements and links your privacy notice; each hiring source gets its own lead webhook, and referral settings are shorter.",
      },
      {
        kind: "new",
        area: "Accounting",
        text: "Office employees get contracts and are paid through Employees payable: pay runs, statements, balances and recurring charges. Accounts payable is now Drivers payable.",
      },
      {
        kind: "new",
        area: "Accounting",
        text: "The Driver Salary report shows what each driver earned, was paid and is still owed, plus the payouts by pay date. Open it from Reports or from the Report tab in Drivers payable. A recurring deduction can now be charged per mile.",
      },
      {
        kind: "new",
        area: "Accounting",
        text: "Sync bills, driver settlements, invoices and their payments to QuickBooks and see where each one stands there; one Sync button also sends work orders, fuel purchases and tolls, and runs in the background.",
      },
      {
        kind: "new",
        area: "Fleet",
        text: "Fleet → Inventory lists your assets by type, with a page and a picture for each asset; the driver page's Inventory tab shows what the driver is responsible for.",
      },
      {
        kind: "new",
        area: "Fleet",
        text: "Insurance is organized by policy, with reports, billing and renewals; Fuel Economy shows each truck's MPG; work orders get a Payments tab; drivers can fill in a pre-trip inspection from a no-login link.",
      },
      {
        kind: "new",
        area: "Safety",
        text: "Safety tickets, license holds and MVR entry: a ticket photo or an MVR can be read into a draft for you. Also new: training lessons and rules, with each driver's training history.",
      },
      {
        kind: "new",
        area: "HR",
        text: "Separations, leave and yard visits each have their own checklists, and every dispatcher has a page with their gross, their trucks and notes.",
      },
      {
        kind: "new",
        area: "Loads",
        text: "Road alerts from the driver app — low bridges, weight limits, closed roads — show on the load and truck pages.",
      },
      {
        kind: "new",
        area: "Everywhere",
        text: "Help & Feedback → Support opens a chat with our team. Admins can publish announcements to their own people, check incoming email for threats in Mail security, and search the Administration menu. You can also search the Drivers list by name or truck number.",
      },
    ],
  },
  {
    version: "1.2.3",
    date: "2026-11-03",
    title: "Organizations, the Safety section, calendar export",
    items: [
      {
        kind: "new",
        area: "Everywhere",
        text: "Your companies live under one organization: pick one, several or all of them in the sidebar, and switch organizations at the top of that menu. Saved Dispatcher filters and dispatcher links from before this release need re-picking — dispatchers are now your organization's members.",
      },
      {
        kind: "new",
        area: "Safety",
        text: "The Safety section: claims, inspections, events, violations, crashes with their crash file, and the Disputes board — each record with its fact strip, what happened, tasks and activity; the driver page gets an Events tab, and fault and pay decisions with the inspection pay rules and the driver's share.",
      },
      {
        kind: "improved",
        area: "Safety",
        text: "SMS outlook rebuilt as Overview, Records and Month by month: alert banners, one card per BASIC that opens its category in place, crash preventability and disputes in the records.",
      },
      {
        kind: "new",
        area: "Dispatch",
        text: "Export the week to Excel from the calendar: the file opens in Google Sheets as the Alternative Calendar grid — every driver of the week with their loads, ENROUTE and status days, totals per dispatcher, and the company's initials beside each load under several companies.",
      },
      {
        kind: "improved",
        area: "Loads",
        text: "The load page's Load info tab now shows the load's company, rate, commodity, status, trip type and which mileage provider computed the miles; the stages ladder shows where a cancelled load stopped; a load without a trip comes back to Load info after editing.",
      },
      {
        kind: "improved",
        area: "Analytics",
        text: "Public Safety Record under several companies asks whose record to open instead of failing — pick the company beside the search.",
      },
      {
        kind: "improved",
        area: "AI chat",
        text: "The company pill in the chat is a filter: all companies, one or several — it decides what the assistant reads and which conversations the history lists, without changing the page's selection. The model picker is hidden while there is one model to choose.",
      },
      {
        kind: "improved",
        area: "Everywhere",
        text: "Filter pickers (quick filters, chips, Add filter) load more rows as you scroll instead of stopping at twenty; a file picked for upload is uploaded once.",
      },
    ],
  },
  {
    version: "1.2.2",
    date: "2026-10-15",
    title: "Fleet map, Routing, task boards and the Rooler bot",
    items: [
      {
        kind: "new",
        area: "Fleet",
        text: "Fleet → Map shows every truck on a live map: search, a dispatcher filter, status chips with counts, and a click on a truck opens its driver, load and position.",
      },
      {
        kind: "new",
        area: "Dispatch",
        text: "Recalculate miles is now the Routing page: compare up to three routes on the map with their miles, driver pay, tolls and margin, avoid toll roads, and price a fuel plan for each route — by fuel network, current tank level and a safety margin — before you save one.",
      },
      {
        kind: "new",
        area: "Dispatch",
        text: "The load map shows the trip's fuel stops, and a fuel plan re-made after a reroute waits on the map for you to approve or reject it.",
      },
      {
        kind: "new",
        area: "Tasks",
        text: "A company task board with your own columns, private and department cards, priorities, labels and several assignees — and every load has a Tasks tab with numbered tasks that open in their own window.",
      },
      {
        kind: "new",
        area: "Integrations",
        text: "Connect the Rooler Telegram bot from your integrations: drivers send documents and inspections through it, you can ask a driver for a CDL or medical card from the document's folder, and an inspection report downloads as a PDF.",
      },
      {
        kind: "improved",
        area: "Dispatch",
        text: "The live board and the dispatch calendar have the new design; the Merged Board (Beta) puts each driver's week next to the board, and a long Reserved queue stays on one line.",
      },
      {
        kind: "improved",
        area: "Dispatch",
        text: "Manual Create takes special instructions for the load and for each stop, and a stop with instructions shows them on hover.",
      },
    ],
  },
  {
    version: "1.2.1",
    date: "2026-09-27",
    title: "Load info tab, invoice pages and exports everywhere",
    items: [
      {
        kind: "new",
        area: "Dispatch",
        text: "The load page has a Load info tab in place of Invoice: load details, mileage, the invoice summary, and the waypoints and trips in tables whose columns you can resize. The Trip tab is laid out as full-width blocks.",
      },
      {
        kind: "new",
        area: "Accounting",
        text: "Invoices open on their own page from any invoice number, and reconciliation runs are built from the invoices you pick, reviewed side by side and finalized. A report the system cannot read is shown as such in Add file.",
      },
      {
        kind: "new",
        area: "Accounting",
        text: "The settlement page has a Summary tab and shows the run period in its header, and a load can be marked TONU.",
      },
      {
        kind: "new",
        area: "Everywhere",
        text: "Export in a table's toolbar exports exactly the rows on screen — boards, reports, accounting, fleet, HR, customers and fuel stops alike.",
      },
      {
        kind: "improved",
        area: "Fleet",
        text: "The New Maintenance form creates one item per selected vehicle, the Truck and Trailer quick filters are the standard multi-select, and the maintenance item page follows the updated design.",
      },
      {
        kind: "fixed",
        area: "Dispatch",
        text: "The Drivers column on the loads board shows the whole crew, the same way the live board does.",
      },
      {
        kind: "fixed",
        area: "Reliability",
        text: 'A page no longer opens on "Something went wrong" when the app briefly cannot reach the server, and live updates connect right after sign-in instead of waiting for a reload.',
      },
    ],
  },
  {
    version: "1.2.0",
    date: "2026-09-21",
    title: "Maintenance calendar, departments and balances",
    items: [
      {
        kind: "new",
        area: "Fleet",
        text: "Maintenance calendar redesigned: click a day to schedule an item on it, hover an item to see its unit, procedure and assignee, and find mileage-based items in the By mileage list beside it.",
      },
      {
        kind: "improved",
        area: "Fleet",
        text: "A maintenance item opens as its own page, and changes are saved with Save instead of as you type — Cancel puts everything back.",
      },
      {
        kind: "improved",
        area: "Fleet",
        text: "Maintenance can be filtered by truck or by trailer, the list shows who each unit is assigned to, and the calendar follows the same filters as the table.",
      },
      {
        kind: "improved",
        area: "Administration",
        text: "Departments redesigned: a department opens as a page with its teams and members, and a team's roster is managed in one window — add people, remove one or several.",
      },
      {
        kind: "new",
        area: "Accounting",
        text: "Driver balances can hold money that goes back to the driver — an escrow or a deposit — next to loans and advances, and an escrow is returned when the driver leaves.",
      },
      {
        kind: "improved",
        area: "Fleet",
        text: "Auto-creating a work order asks only for the invoice file: the vendor, unit, driver and procedure are read from it, and you are warned when the printed total differs from the lines.",
      },
      {
        kind: "fixed",
        area: "Loads",
        text: 'A load without a rate or a weight can be saved, an empty field no longer turns into $0, and the load page no longer shows the word "null".',
      },
      {
        kind: "fixed",
        text: "Create new menu: the best match stays in view while you type, and the list returns to its order when the search is cleared.",
      },
    ],
  },
  {
    version: "1.1.0",
    date: "2026-09-18",
    title: "Integrations, roles and a calmer live board",
    items: [
      {
        kind: "new",
        area: "Integrations",
        text: "Every connection now opens its own page: see whether it is connected and its last error, change its settings, test it or remove it.",
      },
      {
        kind: "new",
        area: "Integrations",
        text: "Several Telegram accounts can run at the same time, and a mailbox that lost access is reconnected in place — its threads keep working.",
      },
      {
        kind: "improved",
        area: "Administration",
        text: "Roles redesigned: System and Custom lists, and each role opens as a page with a searchable permission matrix, Select all and Clear.",
      },
      {
        kind: "improved",
        area: "Accounting",
        text: "Recalculate works the driver pay out from the rate and the figures it is measured on, so a correction can no longer store a pay its own rate contradicts.",
      },
      {
        kind: "improved",
        area: "Dispatch",
        text: "Live board: changing a status, stop or ETA no longer pops a success message — you only hear about it when something fails.",
      },
      {
        kind: "fixed",
        area: "Dispatch",
        text: "Live board spreadsheet view loads in one step instead of filling in column by column, and a status change no longer redraws the whole table.",
      },
    ],
  },
  {
    version: "1.0.0",
    date: "2026-09-18",
    title: "Teams and dispatcher pages",
    items: [
      {
        kind: "new",
        area: "Administration",
        text: "Teams: group people into teams inside a department (Administration → Departments → open a department → Teams).",
      },
      {
        kind: "new",
        area: "Dispatch",
        text: "A driver or a load can now be managed by a whole team instead of one dispatcher — pick People or Teams when assigning. Team-managed rows show the team's members on hover.",
      },
      {
        kind: "new",
        area: "Dispatch",
        text: "Dispatchers got their own list and a page per dispatcher, with a gross board scoped to them. Dispatcher names across the app now open that page.",
      },
      {
        kind: "improved",
        area: "Dispatch",
        text: "One Dispatcher filter with People / Teams tabs on the Live board, Drivers, Loads and the Gross board. The Gross board also gets quick filters for Dispatcher and Driver.",
      },
      {
        kind: "improved",
        text: "Picking a person (assignee, recruiter…): narrow the list by department, then by one of its teams.",
      },
      {
        kind: "improved",
        area: "Accounting",
        text: "Payroll: add drivers to a run straight from the New payroll run picker, and settle, recall, lock or unlock several settlements of a run at once.",
      },
      {
        kind: "fixed",
        area: "Dispatch",
        text: "Live board filters by Load, Current stop and ETA now actually narrow the board.",
      },
      {
        kind: "fixed",
        area: "Dispatch",
        text: "The Gross board's dispatcher filter no longer comes up empty.",
      },
      {
        kind: "fixed",
        area: "Administration",
        text: "The role editor shows a single Cancel / Save pair.",
      },
    ],
  },
];

/** The release currently shipped — the first entry. */
export const LATEST_RELEASE: ChangelogRelease | undefined = CHANGELOG[0];

export const CHANGE_KIND_LABEL: Record<ChangeKind, string> = {
  new: "New",
  improved: "Improved",
  fixed: "Fixed",
};

/** Display order of the kinds inside one release. */
export const CHANGE_KIND_ORDER: readonly ChangeKind[] = ["new", "improved", "fixed"];
