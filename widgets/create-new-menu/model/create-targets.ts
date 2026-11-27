import { newRoleHref } from "@/entities/role";
import type { FeatureKey } from "@/shared/feature-access";
import { PERMISSIONS, type Permission } from "@/shared/rbac";
import { TARGET_COMPANY_PARAM } from "@/shared/tenancy";

/**
 * Create surfaces that open in place. The key drives the lazy host, so a new
 * dialog means one key, one host branch and one row — nothing else moves.
 */
export type CreateDialogKey =
  | "broker"
  | "contact"
  | "place"
  | "candidate"
  | "department"
  | "generalIssue"
  | "fuelStop"
  | "transaction"
  | "vendorBalance"
  | "driverBalance"
  | "financialType";

type CreateTargetBase = {
  id: string;
  /** The row, and the primary search term. */
  label: string;
  /** Extra words the search box should match ("customer" → Broker). */
  keywords?: string;
  /**
   * ALL of these are required to see the row. A `route` row lists the create
   * permission AND the read permission its section guard enforces: the guard
   * would otherwise toast and redirect a member who has `x:create` but not
   * `x:read`, which is worse than never offering the row.
   */
  permissions: readonly Permission[];
  /**
   * All-of feature access (ADR 0005). A row whose feature is hidden OR
   * plan-locked is left out: this menu is an action, and the place to show
   * the upsell is the section's own page, not a menu entry that cannot run.
   */
  requiredFeatures?: readonly FeatureKey[];
};

export type CreateTarget = CreateTargetBase &
  (
    | {
        kind: "route";
        /** App-relative (`/loads/create`): the menu's scoped router adds the organization and the selection. */
        path: string;
        /**
         * The page creates a company-owned row: the company the user chose in
         * the menu (several companies selected) rides along as
         * `?target_company=`, which the page's company field preselects.
         */
        companyOwned?: boolean;
      }
    | {
        kind: "dialog";
        dialog: CreateDialogKey;
        /**
         * The dialog creates a company-owned row and takes a preset company:
         * the menu's choice (several companies selected) is handed to its
         * company field.
         */
        companyOwned?: boolean;
      }
  );

/**
 * The app's major creates, in the order a dispatcher reaches for them —
 * everyday dispatch first, then fleet, people, customers, safety, money,
 * admin. Figma (3844:76090) shows one flat scrolling list with a search box
 * rather than headed groups, so ordering carries the grouping.
 *
 * Deliberately NOT here: anything that needs a parent record to exist first —
 * a stop belongs to a load, a settlement line to a settlement, a company to an
 * organization. A global menu has no parent to hand them, so they stay on the
 * screens that do.
 */
export const CREATE_TARGETS: readonly CreateTarget[] = [
  {
    id: "load",
    label: "Load",
    keywords: "dispatch trip shipment order",
    kind: "route",
    path: "/loads/create",
    companyOwned: true,
    permissions: [PERMISSIONS.LOAD_CREATE, PERMISSIONS.LOAD_READ],
  },
  {
    id: "driver",
    label: "Driver",
    keywords: "hr people hire",
    kind: "route",
    path: "/hr/drivers/new",
    companyOwned: true,
    permissions: [PERMISSIONS.DRIVER_CREATE, PERMISSIONS.DRIVER_READ],
  },
  {
    id: "truck",
    label: "Truck",
    keywords: "fleet vehicle tractor unit",
    kind: "route",
    path: "/fleet/trucks/new",
    companyOwned: true,
    permissions: [PERMISSIONS.TRUCK_CREATE, PERMISSIONS.TRUCK_READ],
  },
  {
    id: "trailer",
    label: "Trailer",
    keywords: "fleet vehicle unit",
    kind: "route",
    path: "/fleet/trailers/new",
    companyOwned: true,
    permissions: [PERMISSIONS.TRAILER_CREATE, PERMISSIONS.TRAILER_READ],
  },
  {
    id: "broker",
    label: "Broker",
    keywords: "customer shipper partner",
    kind: "dialog",
    dialog: "broker",
    permissions: [PERMISSIONS.BROKER_CREATE],
  },
  {
    id: "vendor",
    label: "Vendor",
    keywords: "customer supplier shop partner",
    kind: "route",
    path: "/customers/vendors/new",
    permissions: [PERMISSIONS.VENDOR_CREATE, PERMISSIONS.VENDOR_READ],
  },
  {
    id: "contact",
    label: "Contact",
    keywords: "person organization customer",
    kind: "dialog",
    dialog: "contact",
    permissions: [PERMISSIONS.CONTACT_CREATE],
  },
  {
    id: "place",
    label: "Location",
    keywords: "place address warehouse facility stop",
    kind: "dialog",
    dialog: "place",
    permissions: [PERMISSIONS.PLACE_CREATE],
  },
  {
    id: "candidate",
    label: "Candidate",
    keywords: "hr hiring applicant recruit",
    kind: "dialog",
    dialog: "candidate",
    permissions: [PERMISSIONS.HIRING_CASE_CREATE],
  },
  {
    id: "claim",
    label: "Claim",
    keywords: "safety accident incident insurance",
    kind: "route",
    path: "/safety/claims/new",
    companyOwned: true,
    permissions: [PERMISSIONS.CLAIM_CREATE, PERMISSIONS.CLAIM_READ],
  },
  {
    id: "inspection",
    label: "Inspection",
    keywords: "safety dot roadside report",
    kind: "route",
    path: "/safety/inspection/new",
    companyOwned: true,
    permissions: [PERMISSIONS.INSPECTION_CREATE, PERMISSIONS.INSPECTION_READ],
  },
  {
    id: "ticket",
    label: "Ticket",
    keywords: "safety citation traffic violation fine court",
    kind: "route",
    path: "/safety/tickets/new",
    companyOwned: true,
    // Tickets have no `citation:create`: `citation:manage` is the right the create page guards on.
    permissions: [PERMISSIONS.CITATION_MANAGE, PERMISSIONS.CITATION_READ],
  },
  {
    id: "work-order",
    label: "Work order",
    keywords: "maintenance repair shop service",
    kind: "route",
    path: "/fleet/work-orders/new",
    companyOwned: true,
    permissions: [PERMISSIONS.WORK_ORDER_CREATE, PERMISSIONS.WORK_ORDER_READ],
  },
  {
    id: "general-issue",
    label: "Issue",
    keywords: "task ticket problem follow up",
    kind: "dialog",
    dialog: "generalIssue",
    companyOwned: true,
    permissions: [PERMISSIONS.GENERAL_ISSUE_CREATE],
  },
  {
    id: "fuel-stop",
    label: "Fuel stop",
    keywords: "station truck stop diesel",
    kind: "dialog",
    dialog: "fuelStop",
    permissions: [PERMISSIONS.FUEL_STOP_CREATE],
  },
  {
    id: "transaction",
    label: "Transaction",
    keywords: "accounting ledger payment money",
    kind: "dialog",
    dialog: "transaction",
    permissions: [PERMISSIONS.LEDGER_CREATE],
  },
  {
    id: "vendor-balance",
    label: "Vendor balance",
    keywords: "accounting ap deduction advance loan owed",
    kind: "dialog",
    dialog: "vendorBalance",
    companyOwned: true,
    permissions: [PERMISSIONS.AP_PAYROLL_CREATE],
  },
  {
    id: "driver-balance",
    label: "Driver balance",
    keywords: "accounting ap payroll deduction advance loan escrow",
    kind: "dialog",
    dialog: "driverBalance",
    permissions: [PERMISSIONS.AP_PAYROLL_CREATE],
  },
  {
    id: "financial-type",
    label: "Financial type",
    keywords: "accounting settings charge pay category",
    kind: "dialog",
    dialog: "financialType",
    companyOwned: true,
    permissions: [PERMISSIONS.FINANCIAL_TYPE_CREATE],
  },
  {
    id: "department",
    label: "Department",
    keywords: "hr org team",
    kind: "dialog",
    dialog: "department",
    permissions: [PERMISSIONS.DEPARTMENT_CREATE],
  },
  {
    id: "role",
    label: "Role",
    keywords: "admin permissions access users",
    kind: "route",
    path: newRoleHref(),
    permissions: [PERMISSIONS.ROLE_CREATE, PERMISSIONS.ROLE_READ],
  },
];

/**
 * Where a route row navigates (app-relative; the scoped router adds the org
 * and `?company=`). A company chosen in the menu travels as the create-only
 * `?target_company=` hint — never as `?company=`, which IS the selection and
 * would narrow every list the user goes back to. Rows of org-owned records,
 * and a menu with no choice, get the bare path.
 */
export const createTargetHref = (
  target: Extract<CreateTarget, { kind: "route" }>,
  targetCompanyUuid: string | null,
): string => {
  if (!target.companyOwned || !targetCompanyUuid) return target.path;
  const separator = target.path.includes("?") ? "&" : "?";
  return `${target.path}${separator}${TARGET_COMPANY_PARAM}=${encodeURIComponent(targetCompanyUuid)}`;
};
