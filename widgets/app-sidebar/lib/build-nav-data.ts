import { RiQuestionLine, RiLifebuoyLine, RiShieldLine, RiGasStationLine } from "@remixicon/react";
import { DOCS_HOME_URL } from "@/shared/config/external-links";
import { DISPATCHER_PAGE_ENABLED, SOP_LIBRARY_ENABLED } from "@/shared/config/feature-flags";
import {
  IconClipboardCheck,
  IconFolder,
  IconMarkerPin01,
  IconStar06,
  IconCurrencyDollarCircle,
  IconUserCheck01,
} from "@/shared/ui/icons";
import {
  ArrowLeftRight,
  BarChart3,
  Banknote,
  Bot,
  BookOpen,
  Boxes,
  Bug,
  Building2,
  Calendar,
  CalendarClock,
  CalendarOff,
  CarFront,
  ChartLine,
  CircleDot,
  CircleGauge,
  Gauge,
  ClipboardCheck,
  ClipboardList,
  Cog,
  CreditCard,
  FileSignature,
  FileSpreadsheet,
  FileText,
  Footprints,
  Contact,
  Container,
  HandCoins,
  Headset,
  Landmark,
  LayoutGrid,
  ListChecks,
  MapPin,
  MessageSquareQuote,
  Milestone,
  Network,
  Nfc,
  Phone,
  ReceiptText,
  Scale,
  ScanSearch,
  ShieldCheck,
  Signature,
  Sparkles,
  Store,
  TriangleAlert,
  Truck,
  UserPlus,
  UserRoundSearch,
  Users,
  UsersRound,
  Video,
  Wallet,
  WalletCards,
  Warehouse,
  Wrench,
} from "lucide-react";

import { COMPANY_SETTINGS_ANY_OF, PERMISSIONS } from "@/shared/rbac";

import type { NavFooterGroup, NavMainGroup } from "../model/nav-types";

/**
 * The nav registry. Every `url` is app-relative (`/dispatch/live-board`): the
 * renderers hand it to `<ScopedLink>`, which adds the organization and the
 * company selection, and the active match runs against the pathname with the
 * org segment stripped. An item is active for its whole prefix unless
 * `activePathPrefix` / `activeExact` say otherwise (`isNavItemActive`).
 */
export const buildNavData = (): {
  navMain: NavMainGroup[];
  navFooter: NavFooterGroup;
} => ({
  navMain: [
    {
      // The company task board (BAC-425) — the general "work we have to do" surface,
      // top level by design: it belongs to no module.
      title: "Task board",
      groupIcon: IconClipboardCheck,
      items: [
        {
          title: "Task board",
          url: "/task-board",
          requiredPermissions: [PERMISSIONS.TASK_READ],
          icon: IconClipboardCheck,
        },
      ],
    },
    {
      title: "Dispatch",
      groupIcon: ClipboardList,
      items: [
        {
          title: "Live board",
          url: "/dispatch/live-board",
          requiredPermissions: [PERMISSIONS.LIVE_BOARD_READ],
          icon: CircleGauge,
        },
        {
          title: "Calendar",
          url: "/dispatch/calendar",
          requiredPermissions: [PERMISSIONS.GROSS_BOARD_READ],
          icon: Calendar,
        },
        {
          title: "Analytics",
          url: "/dispatch/analytics",
          requiredPermissions: [PERMISSIONS.ANALYTICS_READ],
          icon: BarChart3,
        },
        {
          // `/edi` itself branches on account status (request form / ladder /
          // redirect into the tabbed workspace) — same pattern as Live board
          // being one entry point for a screen with its own internal state.
          title: "EDI",
          url: "/edi",
          requiredPermissions: [PERMISSIONS.EDI_ACCOUNT_READ, PERMISSIONS.EDI_SETUP_REQUEST_READ],
          // No `singleCompany`: the tenders / partners lists span the selection;
          // only the account landing is per company, and under several
          // companies `/edi` goes straight to the lists.
          icon: Network,
        },
      ],
    },
    {
      title: "Loads",
      groupIcon: FileText,
      items: [
        {
          // All / Unassigned / Dispatched / Enroute / Completed are `?tab=`s on
          // one page — the load lifecycle, not separate destinations.
          title: "Load management",
          url: "/loads",
          requiredPermissions: [PERMISSIONS.LOAD_READ],
          icon: ClipboardList,
        },
      ],
    },
    {
      // The company-wide BAC-331 hub (Overview/Drivers/Fleet/…); the
      // dispatch-scoped dashboard stays under Dispatch → Analytics.
      title: "Analytics",
      groupIcon: BarChart3,
      items: [
        {
          title: "Analytics",
          url: "/analytics",
          requiredPermissions: [PERMISSIONS.ANALYTICS_READ],
          icon: BarChart3,
        },
      ],
    },
    {
      title: "Accounting",
      groupIcon: Landmark,
      items: [
        {
          title: "Accounts Receivable",
          url: "/accounting/accounts-receivable",
          requiredPermissions: [PERMISSIONS.AR_BATCH_READ],
          icon: HandCoins,
        },
        {
          // The drivers' payroll. The address keeps the section's former name
          // ("Accounts Payable"): links and pins live on it.
          title: "Drivers Payable",
          url: "/accounting/accounts-payable/runs",
          requiredPermissions: [PERMISSIONS.AP_PAYROLL_READ],
          icon: Wallet,
          activePathPrefix: "/accounting/accounts-payable",
        },
        {
          // The office staff's pay: pay runs, statements, the report.
          title: "Employees Payable",
          url: "/accounting/employees-payable",
          requiredPermissions: [PERMISSIONS.EMPLOYEE_PAY_READ],
          icon: WalletCards,
        },
        {
          title: "Bills",
          url: "/accounting/bills",
          requiredPermissions: [PERMISSIONS.BILLS_READ],
          icon: ReceiptText,
        },
        {
          title: "Balances",
          url: "/accounting/balances",
          // Driver / vendor balances, or the employees' (its own tab).
          requiredPermissions: [PERMISSIONS.AP_PAYROLL_READ, PERMISSIONS.EMPLOYEE_PAY_READ],
          icon: Scale,
        },
        {
          title: "Asset Ledger",
          url: "/accounting/assets",
          requiredPermissions: [PERMISSIONS.ASSET_READ],
          icon: Banknote,
        },
        {
          title: "Transactions",
          url: "/accounting/transactions",
          requiredPermissions: [PERMISSIONS.LEDGER_READ],
          icon: ArrowLeftRight,
        },
      ],
    },
    {
      title: "Customer management",
      groupIcon: Building2,
      items: [
        {
          title: "Broker",
          url: "/customers/brokers",
          requiredPermissions: [PERMISSIONS.BROKER_READ],
          icon: Building2,
        },
        {
          title: "Places",
          url: "/customers/places",
          requiredPermissions: [PERMISSIONS.PLACE_READ],
          icon: MapPin,
        },
        {
          title: "Vendors",
          url: "/customers/vendors",
          requiredPermissions: [PERMISSIONS.VENDOR_READ],
          icon: Store,
        },
      ],
    },
    {
      title: "Fleet",
      groupIcon: Truck,
      items: [
        {
          // Figma 5172:81740 — where every truck is now, first in Fleet.
          title: "Map",
          url: "/fleet/map",
          requiredPermissions: [PERMISSIONS.TRUCK_READ],
          icon: IconMarkerPin01,
          activePathPrefix: "/fleet/map",
        },
        {
          title: "Trucks",
          url: "/fleet/trucks",
          requiredPermissions: [PERMISSIONS.TRUCK_READ],
          icon: Truck,
        },
        {
          title: "Trailers",
          url: "/fleet/trailers",
          requiredPermissions: [PERMISSIONS.TRAILER_READ],
          icon: Container,
        },
        {
          title: "Work Orders",
          url: "/fleet/work-orders",
          requiredPermissions: [PERMISSIONS.WORK_ORDER_READ],
          icon: Wrench,
        },
        {
          title: "Yard visits",
          url: "/fleet/yard-visits",
          requiredPermissions: [PERMISSIONS.YARD_VISIT_READ],
          icon: Warehouse,
        },
        {
          title: "Issues",
          url: "/fleet/issues",
          requiredPermissions: [PERMISSIONS.ISSUE_READ],
          icon: ListChecks,
        },
        {
          title: "Maintenance",
          url: "/fleet/maintenance",
          requiredPermissions: [PERMISSIONS.MAINTENANCE_READ],
          icon: Gauge,
        },
        {
          title: "PTI",
          url: "/fleet/pti",
          requiredPermissions: [PERMISSIONS.PTI_READ],
          icon: ClipboardCheck,
        },
        {
          title: "Inventory",
          url: "/fleet/inventory",
          requiredPermissions: [PERMISSIONS.INVENTORY_ASSET_READ],
          icon: Boxes,
        },
        {
          // Coverages, unit notices, usage reports, policy documents and the
          // FMCSA liability watch (docs/guides/fleet/05–07). Coverages read on
          // claim:read, the rest on fleet_insurance:read — either opens the page.
          title: "Insurance",
          url: "/fleet/insurance",
          requiredPermissions: [PERMISSIONS.FLEET_INSURANCE_READ, PERMISSIONS.CLAIM_READ],
          icon: ShieldCheck,
          activePathPrefix: "/fleet/insurance",
        },
      ],
    },
    {
      title: "Human Resources",
      groupIcon: UsersRound,
      forceCollapsible: true,
      items: [
        {
          title: "Drivers",
          url: "/hr/drivers",
          requiredPermissions: [PERMISSIONS.DRIVER_READ],
          icon: Users,
        },
        {
          // Office staff: every member who is not a driver.
          title: "Employees",
          url: "/hr/employees",
          requiredPermissions: [PERMISSIONS.EMPLOYEE_READ],
          icon: UsersRound,
        },
        // Parked with the page itself (BAC-429) — see `DISPATCHER_PAGE_ENABLED`.
        ...(DISPATCHER_PAGE_ENABLED
          ? [
              {
                title: "Dispatchers",
                url: "/hr/dispatchers",
                requiredPermissions: [PERMISSIONS.DISPATCHER_READ],
                icon: Headset,
              },
            ]
          : []),
        {
          title: "ATS",
          url: "/hr/candidates",
          requiredPermissions: [PERMISSIONS.CANDIDATE_READ],
          icon: UserRoundSearch,
        },
        {
          // Every hiring case's document requests in one list (guide 09).
          title: "Document requests",
          url: "/hr/document-requests",
          requiredPermissions: [PERMISSIONS.HIRING_CASE_READ],
          icon: FileText,
          activePathPrefix: "/hr/document-requests",
        },
        {
          // Orientations and road tests across every case, by day (guide 02b).
          title: "Hiring schedule",
          url: "/hr/hiring-schedule",
          requiredPermissions: [PERMISSIONS.HIRING_CASE_READ],
          icon: CalendarClock,
          activePathPrefix: "/hr/hiring-schedule",
        },
        {
          title: "Boarding",
          url: "/hr/boarding",
          requiredPermissions: [PERMISSIONS.ONBOARDING_READ, PERMISSIONS.OFFBOARDING_READ],
          icon: Footprints,
        },
        {
          // Driver, owner AND employee contracts — the page tabs carry the
          // distinction, the nav entry covers all three.
          title: "Contracts",
          url: "/hr/contracts",
          requiredPermissions: [
            PERMISSIONS.DRIVER_CONTRACTS_READ,
            PERMISSIONS.OWNER_CONTRACTS_READ,
            PERMISSIONS.EMPLOYEE_CONTRACTS_READ,
          ],
          icon: FileSignature,
        },
        {
          title: "Feedback",
          url: "/hr/feedback",
          requiredPermissions: [PERMISSIONS.FEEDBACK_READ],
          icon: MessageSquareQuote,
        },
        {
          title: "Meetings calendar",
          url: "/hr/meetings-calendar",
          requiredPermissions: [PERMISSIONS.INTERVIEW_READ],
          icon: Calendar,
        },
        {
          title: "Referrals payout",
          url: "/hr/referrals",
          requiredPermissions: [PERMISSIONS.REFERRAL_REWARD_READ],
          icon: UserPlus,
        },
        {
          title: "Leave request",
          url: "/hr/leave-request",
          requiredPermissions: [PERMISSIONS.LEAVE_REQUEST_READ],
          icon: CalendarOff,
        },
      ],
    },
    {
      title: "Safety",
      groupIcon: RiShieldLine,
      items: [
        {
          title: "Compliance",
          url: "/safety/compliance",
          requiredPermissions: [PERMISSIONS.COMPLIANCE_READ],
          icon: ClipboardCheck,
        },
        {
          title: "Inspections",
          url: "/safety/inspection",
          requiredPermissions: [PERMISSIONS.INSPECTION_READ],
          icon: ScanSearch,
        },
        {
          title: "Violations",
          url: "/safety/violations",
          requiredPermissions: [PERMISSIONS.INSPECTION_READ],
          icon: TriangleAlert,
          activePathPrefix: "/safety/violations",
        },
        {
          title: "Crashes",
          url: "/safety/crashes",
          requiredPermissions: [PERMISSIONS.INSPECTION_READ],
          icon: CarFront,
          activePathPrefix: "/safety/crashes",
        },
        {
          title: "Disputes",
          url: "/safety/disputes",
          requiredPermissions: [PERMISSIONS.DATAQS_READ],
          icon: Scale,
          activePathPrefix: "/safety/disputes",
        },
        {
          title: "SMS outlook",
          url: "/safety/sms-outlook",
          requiredPermissions: [PERMISSIONS.INSPECTION_READ],
          icon: ChartLine,
          activePathPrefix: "/safety/sms-outlook",
        },
        {
          title: "Claims",
          url: "/safety/claims",
          requiredPermissions: [PERMISSIONS.CLAIM_READ],
          icon: RiShieldLine,
          activePathPrefix: "/safety/claims",
        },
        {
          title: "Incident files",
          url: "/safety/incident-files",
          requiredPermissions: [PERMISSIONS.CLAIM_READ],
          icon: IconFolder,
          activePathPrefix: "/safety/incident-files",
        },
        {
          title: "Events",
          url: "/safety/events",
          requiredPermissions: [PERMISSIONS.SAFETY_EVENT_READ],
          icon: Video,
          activePathPrefix: "/safety/events",
        },
        {
          title: "Coaching & training",
          url: "/safety/coaching",
          requiredPermissions: [PERMISSIONS.SAFETY_EVENT_READ, PERMISSIONS.TRAINING_MANAGE],
          icon: IconUserCheck01,
          activePathPrefix: "/safety/coaching",
        },
        {
          title: "Pay decisions",
          url: "/safety/pay-decisions",
          requiredPermissions: [PERMISSIONS.PAY_DECISION_READ],
          icon: IconCurrencyDollarCircle,
          activePathPrefix: "/safety/pay-decisions",
        },
        {
          title: "Tickets",
          url: "/safety/tickets",
          requiredPermissions: [PERMISSIONS.CITATION_READ],
          icon: ReceiptText,
          activePathPrefix: "/safety/tickets",
        },
        {
          title: "License holds",
          url: "/safety/license-holds",
          requiredPermissions: [PERMISSIONS.CITATION_READ],
          icon: CircleDot,
          activePathPrefix: "/safety/license-holds",
        },
      ],
    },
    {
      // The company-wide E-sign section (Documenso packages, documents,
      // templates) — top level: it belongs to no module, hiring is one owner.
      title: "E-sign",
      groupIcon: Signature,
      items: [
        {
          title: "E-sign",
          url: "/esign",
          requiredPermissions: [PERMISSIONS.SIGNATURE_READ],
          icon: Signature,
          activePathPrefix: "/esign",
        },
      ],
    },
    {
      title: "Fuel",
      groupIcon: RiGasStationLine,
      items: [
        {
          title: "Fuel Stops",
          url: "/fuel",
          requiredPermissions: [PERMISSIONS.FUEL_STOP_READ],
          icon: RiGasStationLine,
          activeExact: true,
        },
        {
          title: "Transactions",
          url: "/fuel/transactions",
          requiredPermissions: [PERMISSIONS.FUEL_TRANSACTION_READ],
          icon: ReceiptText,
        },
        {
          title: "Cards",
          url: "/fuel/cards",
          requiredPermissions: [PERMISSIONS.FUEL_CARD_READ],
          icon: CreditCard,
        },
        {
          title: "Fuel Economy",
          url: "/fuel/economy",
          requiredPermissions: [PERMISSIONS.TRUCK_READ],
          icon: Gauge,
        },
      ],
    },
    {
      title: "Tolls",
      groupIcon: Milestone,
      items: [
        {
          title: "Transactions",
          // Exact: the prefix would also match `/tolls/devices`.
          url: "/tolls",
          requiredPermissions: [PERMISSIONS.TOLL_READ],
          icon: ReceiptText,
          activeExact: true,
        },
        {
          title: "Devices",
          url: "/tolls/devices",
          requiredPermissions: [PERMISSIONS.TOLL_DEVICE_READ],
          icon: Nfc,
        },
      ],
    },
    {
      // A single link, not an expandable group — the individual reports live
      // behind a block-grid landing page (`/reports`), not sidebar sub-items.
      title: "Reports",
      groupIcon: FileSpreadsheet,
      items: [
        {
          title: "Reports",
          url: "/reports",
          requiredPermissions: [PERMISSIONS.REPORT_READ],
          icon: FileSpreadsheet,
        },
      ],
    },
    {
      title: "AI Agents",
      groupIcon: Sparkles,
      forceCollapsible: true,
      items: [
        {
          // Custom chat agents (docs/guides/ai-agents.md) — part of the AI chat, behind
          // its flag; the route is gated the same way.
          title: "Chat agents",
          url: "/agents/chat",
          requiredPermissions: [PERMISSIONS.AI_CHAT],
          requiredFeatures: ["ui-ai-chat-web"],
          icon: IconStar06,
          activePathPrefix: "/agents/chat",
        },
        {
          title: "Assistants",
          url: "/agents/assistants",
          requiredPermissions: [PERMISSIONS.VOICE_READ],
          icon: Bot,
        },
        {
          // Calls and batches are `?tab=`s on this one page — a batch is a
          // fan-out of calls, not a separate destination. Telephony moved to
          // Administration.
          title: "Logs",
          url: "/agents/logs",
          requiredPermissions: [PERMISSIONS.VOICE_READ],
          icon: Phone,
        },
      ],
    },
    {
      title: "General",
      groupIcon: LayoutGrid,
      forceCollapsible: true,
      items: [
        {
          title: "Issues",
          url: "/general/issues",
          requiredPermissions: [PERMISSIONS.GENERAL_ISSUE_READ],
          icon: CircleDot,
        },
        {
          title: "Department",
          url: "/general/department",
          requiredPermissions: [PERMISSIONS.DEPARTMENT_READ],
          icon: Building2,
        },
        // Behind `SOP_LIBRARY_ENABLED` (dev builds only) until phases 1–3 ship.
        ...(SOP_LIBRARY_ENABLED
          ? [
              {
                title: "SOP library",
                url: "/general/sops",
                requiredPermissions: [PERMISSIONS.DEPARTMENT_READ],
                icon: BookOpen,
              },
            ]
          : []),
        {
          title: "Contacts",
          url: "/general/contacts",
          requiredPermissions: [PERMISSIONS.CONTACT_READ],
          icon: Contact,
        },
      ],
    },
    {
      title: "Administration",
      items: [
        {
          title: "Administration",
          url: "/company-settings",
          icon: Cog,
        },
      ],
      requiredPermissions: [...COMPANY_SETTINGS_ANY_OF],
    },
  ],
  navFooter: {
    title: "Help & Feedback",
    groupIcon: RiQuestionLine,
    items: [
      {
        title: "Report Bug",
        icon: Bug,
        action: "report-bug",
      },
      {
        title: "Help Center",
        url: DOCS_HOME_URL,
        icon: RiQuestionLine,
      },
      {
        title: "Support",
        icon: RiLifebuoyLine,
        action: "support",
      },
      {
        // The "What's new" page has always been reachable by URL only; the
        // link is the first feature rolled out per company through the
        // feature-access contract (ADR 0005) — off, and the page stays
        // URL-only as before.
        title: "What's new",
        url: "/changelog",
        icon: IconStar06,
        requiredFeatures: ["ui-changelog-link"],
      },
    ],
  },
});
