"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Command as CommandPrimitive, defaultFilter } from "cmdk";
import { DOCS_HOME_URL } from "@/shared/config/external-links";
import { DISPATCHER_PAGE_ENABLED } from "@/shared/config/feature-flags";
import {
  ArrowRightLeft,
  BarChart3Icon,
  BellIcon,
  Blocks,
  BookOpen,
  Bug,
  Building2,
  CalendarIcon,
  CarFront,
  ChartLine,
  CircleGauge,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileText,
  Fuel,
  HandCoins,
  Headset,
  LifeBuoy,
  Mail,
  MapPin,
  Package,
  Palette,
  CircleDot,
  ReceiptText,
  Scale,
  ScanSearch,
  Settings2,
  Shield,
  ShieldCheck,
  Warehouse,
  Signature,
  Store,
  TriangleAlert,
  Truck,
  UsersIcon,
  Video,
  Wallet,
  WalletCards,
  Wrench,
} from "lucide-react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/shared/ui/components/command";
import {
  MorphDialog,
  MorphDialogContainer,
  MorphDialogContent,
  MorphDialogShared,
  MorphDialogTrigger,
} from "@/shared/ui/components/morph-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { cn } from "@/shared/lib/cn";
import { CompanyBadge, ShortcutChip, useScopedRouter, useShowCompanyColumn } from "@/shared/ui";
import { openSupportChat } from "@/features/support-chat";
import {
  IconChevronDown,
  IconCurrencyDollarCircle,
  IconFolder,
  IconLock01,
  IconSearchLg,
  IconShield02,
  IconUserCheck01,
} from "@/shared/ui/icons";
import {
  filterByFeatures,
  useFeatureAccessLookup,
  type FeatureKey,
  type PlanKey,
} from "@/shared/feature-access";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";

import { useScopeKeyOptional, type ScopeKey } from "@/shared/tenancy";
import {
  COMPANY_SETTINGS_ANY_OF,
  hasAnyPermission,
  PERMISSIONS,
  usePermissions,
  type Permission,
} from "@/shared/rbac";

import { useCommandPalette, useGlobalSearch } from "../hooks";
import { COMPANY_SETTINGS_NAV_SECTIONS } from "@/widgets/company-settings";

import { administrationPaletteItems } from "../model/administration-items";
import type { GlobalSearchEntityType, GlobalSearchItem } from "../hooks";

type PaletteItem = {
  label: string;
  icon: React.ElementType;
  /** App-relative path under the organization (`/loads`); the scoped router adds the org and selection. */
  tenantPath?: string;
  /** Global in-app path (`/login`) — rendered as given. */
  path?: string;
  /** External URL (new tab). */
  href?: string;
  /** Special client-side action. */
  action?: "report-bug" | "support";
  /** Any-of: hidden once auth/me resolves without one of these. */
  requiredPermissions?: Permission[];
  /** All-of feature access (ADR 0005): hidden drops the row, plan-locked badges it. */
  requiredFeatures?: FeatureKey[];
  /** More words the entry is found by (cmdk `keywords`) — a group, a former name. */
  keywords?: string[];
  /** Listed only once something is typed: the idle list stays the short one. */
  searchOnly?: true;
  /** Set by the feature filter, not by the registry. */
  locked?: { requiredPlan: PlanKey | null };
};

type PaletteGroup = {
  heading: string;
  items: PaletteItem[];
};

const PALETTE_GROUPS: PaletteGroup[] = [
  {
    heading: "Dispatch",
    items: [
      {
        label: "Live board",
        icon: CircleGauge,
        tenantPath: "/dispatch/live-board",
        requiredPermissions: [PERMISSIONS.LIVE_BOARD_READ],
      },
      {
        label: "Calendar",
        icon: CalendarIcon,
        tenantPath: "/dispatch/calendar",
        requiredPermissions: [PERMISSIONS.GROSS_BOARD_READ],
      },
      {
        label: "Analytics",
        icon: BarChart3Icon,
        tenantPath: "/dispatch/analytics",
        requiredPermissions: [PERMISSIONS.ANALYTICS_READ],
      },
    ],
  },
  {
    heading: "Loads",
    items: [
      {
        label: "Load management",
        icon: ClipboardList,
        tenantPath: "/loads",
        requiredPermissions: [PERMISSIONS.LOAD_READ],
      },
    ],
  },
  {
    heading: "Fleet",
    items: [
      {
        label: "Drivers",
        icon: UsersIcon,
        tenantPath: "/hr/drivers",
        requiredPermissions: [PERMISSIONS.DRIVER_READ],
      },
      {
        label: "Trucks",
        icon: Truck,
        tenantPath: "/fleet/trucks",
        requiredPermissions: [PERMISSIONS.TRUCK_READ],
      },
      {
        label: "Trailers",
        icon: Package,
        tenantPath: "/fleet/trailers",
        requiredPermissions: [PERMISSIONS.TRAILER_READ],
      },
      {
        label: "Insurance",
        icon: ShieldCheck,
        tenantPath: "/fleet/insurance",
        requiredPermissions: [PERMISSIONS.FLEET_INSURANCE_READ, PERMISSIONS.CLAIM_READ],
      },
      {
        label: "Yard visits",
        icon: Warehouse,
        tenantPath: "/fleet/yard-visits",
        requiredPermissions: [PERMISSIONS.YARD_VISIT_READ],
      },
    ],
  },
  {
    heading: "Customer management",
    items: [
      {
        label: "Broker",
        icon: Building2,
        tenantPath: "/customers/brokers",
        requiredPermissions: [PERMISSIONS.BROKER_READ],
      },
      {
        label: "Places",
        icon: MapPin,
        tenantPath: "/customers/places",
        requiredPermissions: [PERMISSIONS.PLACE_READ],
      },
    ],
  },
  {
    heading: "Fuel",
    items: [
      {
        label: "Fuel Stops",
        icon: Fuel,
        tenantPath: "/fuel",
        requiredPermissions: [PERMISSIONS.FUEL_STOP_READ],
      },
      {
        label: "Fuel Transactions",
        icon: ReceiptText,
        tenantPath: "/fuel/transactions",
        requiredPermissions: [PERMISSIONS.FUEL_TRANSACTION_READ],
      },
      {
        label: "Fuel Cards",
        icon: CreditCard,
        tenantPath: "/fuel/cards",
        requiredPermissions: [PERMISSIONS.FUEL_CARD_READ],
      },
      {
        label: "Fuel Economy",
        icon: CircleGauge,
        tenantPath: "/fuel/economy",
        requiredPermissions: [PERMISSIONS.TRUCK_READ],
        keywords: ["mpg", "miles per gallon"],
      },
    ],
  },
  {
    heading: "Safety",
    items: [
      {
        label: "Compliance",
        icon: ClipboardCheck,
        tenantPath: "/safety/compliance",
        requiredPermissions: [PERMISSIONS.COMPLIANCE_READ],
      },
      {
        label: "Inspections",
        icon: ScanSearch,
        tenantPath: "/safety/inspection",
        requiredPermissions: [PERMISSIONS.INSPECTION_READ],
      },
      {
        label: "Violations",
        icon: TriangleAlert,
        tenantPath: "/safety/violations",
        requiredPermissions: [PERMISSIONS.INSPECTION_READ],
      },
      {
        label: "Crashes",
        icon: CarFront,
        tenantPath: "/safety/crashes",
        requiredPermissions: [PERMISSIONS.INSPECTION_READ],
      },
      {
        label: "Disputes",
        icon: Scale,
        tenantPath: "/safety/disputes",
        requiredPermissions: [PERMISSIONS.DATAQS_READ],
      },
      {
        label: "SMS outlook",
        icon: ChartLine,
        tenantPath: "/safety/sms-outlook",
        requiredPermissions: [PERMISSIONS.INSPECTION_READ],
      },
      {
        label: "Claims",
        icon: Shield,
        tenantPath: "/safety/claims",
        requiredPermissions: [PERMISSIONS.CLAIM_READ],
      },
      {
        label: "Incident files",
        icon: IconFolder,
        tenantPath: "/safety/incident-files",
        requiredPermissions: [PERMISSIONS.CLAIM_READ],
      },
      {
        label: "Safety events",
        icon: Video,
        tenantPath: "/safety/events",
        requiredPermissions: [PERMISSIONS.SAFETY_EVENT_READ],
      },
      {
        label: "Coaching & training",
        icon: IconUserCheck01,
        tenantPath: "/safety/coaching",
        requiredPermissions: [PERMISSIONS.SAFETY_EVENT_READ, PERMISSIONS.TRAINING_MANAGE],
      },
      {
        label: "Pay decisions",
        icon: IconCurrencyDollarCircle,
        tenantPath: "/safety/pay-decisions",
        requiredPermissions: [PERMISSIONS.PAY_DECISION_READ],
      },
      {
        label: "Tickets",
        icon: ReceiptText,
        tenantPath: "/safety/tickets",
        requiredPermissions: [PERMISSIONS.CITATION_READ],
      },
      {
        label: "License holds",
        icon: CircleDot,
        tenantPath: "/safety/license-holds",
        requiredPermissions: [PERMISSIONS.CITATION_READ],
      },
    ],
  },
  {
    heading: "Cyber defense",
    items: [
      {
        label: "Cyber defense",
        icon: IconShield02,
        tenantPath: "/cyber-defense",
        requiredPermissions: [
          PERMISSIONS.PERSONAL_INTEGRATION_READ,
          PERMISSIONS.MAIL_SECURITY_READ,
        ],
        keywords: ["mail security"],
      },
    ],
  },
  {
    heading: "E-sign",
    items: [
      {
        label: "E-sign",
        icon: Signature,
        tenantPath: "/esign",
        requiredPermissions: [PERMISSIONS.SIGNATURE_READ],
      },
    ],
  },
  {
    heading: "Accounting",
    items: [
      {
        label: "Accounts Receivable",
        icon: HandCoins,
        tenantPath: "/accounting/accounts-receivable",
        requiredPermissions: [PERMISSIONS.AR_BATCH_READ],
      },
      {
        label: "Drivers Payable",
        icon: Wallet,
        tenantPath: "/accounting/accounts-payable/runs",
        requiredPermissions: [PERMISSIONS.AP_PAYROLL_READ],
        keywords: ["accounts payable", "payroll"],
      },
      {
        label: "Employees Payable",
        icon: WalletCards,
        tenantPath: "/accounting/employees-payable",
        requiredPermissions: [PERMISSIONS.EMPLOYEE_PAY_READ],
        keywords: ["accounts payable", "employee pay", "salary"],
      },
    ],
  },
  {
    heading: "Administration",
    items: [
      {
        label: "Administration",
        icon: Settings2,
        tenantPath: "/company-settings",
        requiredPermissions: [...COMPANY_SETTINGS_ANY_OF],
        keywords: ["company settings"],
      },
      // Every page of the Administration rail, from the rail's own list.
      ...administrationPaletteItems(COMPANY_SETTINGS_NAV_SECTIONS),
    ],
  },
  {
    // The Account settings tabs (`app/[org]/settings/layout.tsx`).
    heading: "Settings",
    items: [
      {
        label: "Profile",
        icon: UsersIcon,
        tenantPath: "/settings/profile",
        keywords: ["account"],
      },
      { label: "Security", icon: ShieldCheck, tenantPath: "/settings/security" },
      { label: "Notifications", icon: BellIcon, tenantPath: "/settings/notifications" },
      { label: "Templates", icon: FileText, tenantPath: "/settings/templates" },
      { label: "Integrations", icon: Blocks, tenantPath: "/settings/integrations" },
      {
        label: "Email rules",
        icon: Mail,
        tenantPath: "/settings/email-rules",
        requiredPermissions: [PERMISSIONS.IMPORT_RULE_READ],
      },
      { label: "Appearance", icon: Palette, tenantPath: "/settings/appearance" },
    ],
  },
  {
    heading: "Help & feedback",
    items: [
      { label: "Report Bug", icon: Bug, action: "report-bug" },
      { label: "Help Center", icon: BookOpen, href: DOCS_HOME_URL },
      { label: "Support", icon: LifeBuoy, action: "support" },
    ],
  },
];

const ALL_SCOPE = "all";

/** Which entity types `GET /core/search` covers for each scope; scopes not listed are nav-only. */
const SCOPE_SEARCH_TYPES: Record<string, readonly GlobalSearchEntityType[]> = {
  [ALL_SCOPE]: [
    "load",
    "driver",
    "truck",
    "trailer",
    "broker",
    "place",
    "vendor",
    "work_order",
    "bill",
    "transaction",
    "claim",
    "inspection",
    "dispatcher",
  ],
  Loads: ["load"],
  Fleet: ["driver", "truck", "trailer", "work_order"],
  "Customer management": ["broker", "place", "vendor"],
  Safety: ["claim", "inspection"],
  Accounting: ["bill", "transaction"],
};

/** Read permission that governs each search result type — results the user can't open are not requested. */
const SEARCH_TYPE_PERMISSIONS: Record<GlobalSearchEntityType, Permission> = {
  load: PERMISSIONS.LOAD_READ,
  driver: PERMISSIONS.DRIVER_READ,
  truck: PERMISSIONS.TRUCK_READ,
  trailer: PERMISSIONS.TRAILER_READ,
  broker: PERMISSIONS.BROKER_READ,
  place: PERMISSIONS.PLACE_READ,
  vendor: PERMISSIONS.VENDOR_READ,
  work_order: PERMISSIONS.WORK_ORDER_READ,
  bill: PERMISSIONS.BILLS_READ,
  transaction: PERMISSIONS.LEDGER_READ,
  claim: PERMISSIONS.CLAIM_READ,
  inspection: PERMISSIONS.INSPECTION_READ,
  dispatcher: PERMISSIONS.DISPATCHER_READ,
};

const SEARCH_TYPE_ICONS: Record<GlobalSearchEntityType, React.ElementType> = {
  load: ClipboardList,
  driver: UsersIcon,
  truck: Truck,
  trailer: Package,
  broker: Building2,
  place: MapPin,
  vendor: Store,
  work_order: Wrench,
  bill: ReceiptText,
  transaction: ArrowRightLeft,
  claim: Shield,
  inspection: ClipboardCheck,
  dispatcher: Headset,
};

/**
 * Server results are already ranked by ES (typo-tolerant, not substring-based),
 * so cmdk's client-side fuzzy filter must not re-score them — command-score
 * drops e.g. "reza" against an opaque uuid value. Nav items keep the default
 * fuzzy matching.
 */
const SEARCH_RESULT_VALUE_PREFIX = "search-result:";

const paletteFilter = (value: string, search: string, keywords?: string[]) =>
  value.startsWith(SEARCH_RESULT_VALUE_PREFIX) ? 1 : defaultFilter(value, search, keywords);

function HighlightedLabel({ label, query }: { label: string; query: string }) {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const lower = label.toLowerCase();
  const ranges: Array<[number, number]> = [];
  for (const token of tokens) {
    let from = 0;
    let index = lower.indexOf(token, from);
    while (index !== -1) {
      ranges.push([index, index + token.length]);
      from = index + token.length;
      index = lower.indexOf(token, from);
    }
  }
  if (ranges.length === 0) return <span>{label}</span>;
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([range[0], range[1]]);
  }
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  merged.forEach(([start, end], i) => {
    if (start > cursor) parts.push(label.slice(cursor, start));
    parts.push(
      <mark key={i} className="rounded-[3px] bg-primary/15 font-semibold text-current">
        {label.slice(start, end)}
      </mark>,
    );
    cursor = end;
  });
  if (cursor < label.length) parts.push(label.slice(cursor));
  return <span>{parts}</span>;
}

function ScopeDropdown({
  scopeLabel,
  onScopeChange,
  className,
}: {
  scopeLabel: string;
  onScopeChange: (scope: string) => void;
  className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          // Keep opening the scope menu from also opening the palette (the
          // topbar copy lives inside the MorphDialogTrigger).
          onClick={(event) => event.stopPropagation()}
          className={cn(
            "flex h-full shrink-0 items-center gap-1 border-r border-line px-3 text-sm font-medium text-label outline-none hover:bg-accent/50 focus-visible:bg-accent/50",
            className,
          )}
          aria-label="Search scope"
        >
          {scopeLabel}
          <IconChevronDown className="size-5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem onSelect={() => onScopeChange(ALL_SCOPE)}>All</DropdownMenuItem>
        {PALETTE_GROUPS.map((group) => (
          <DropdownMenuItem key={group.heading} onSelect={() => onScopeChange(group.heading)}>
            {group.heading}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Everything that re-renders per keystroke lives here, below the morph
 * boundary. The topbar copy of the shared pill must not re-render while the
 * dialog is open — both copies share a framer-motion layoutId, and re-renders
 * make the projection re-evaluate, flashing the topbar pill on every input.
 * Mounted only while the dialog is open, so query state resets on close.
 */
function PaletteDialogBody({
  scopeLabel,
  placeholder,
  onScopeChange,
  searchTypes,
  scopeKey,
  visibleGroups,
  onSelectNav,
  onSelectSearchResult,
}: {
  scopeLabel: string;
  placeholder: string;
  onScopeChange: (scope: string) => void;
  searchTypes: readonly GlobalSearchEntityType[];
  scopeKey: ScopeKey | null;
  visibleGroups: PaletteGroup[];
  onSelectNav: (item: PaletteItem) => void;
  onSelectSearchResult: (item: GlobalSearchItem) => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const debouncedQuery = useDebouncedValue(query, 200);
  // Under several companies a hit names its company, like a list row does.
  const showCompany = useShowCompanyColumn();
  const { groups: searchGroups } = useGlobalSearch({
    query: debouncedQuery,
    types: searchTypes,
    enabled: true,
    scopeKey,
  });

  // The search-only entries (every Administration page) join once something is typed.
  const typing = query.trim().length > 0;
  const listedGroups = typing
    ? visibleGroups
    : visibleGroups
        .map((group) => ({ ...group, items: group.items.filter((item) => !item.searchOnly) }))
        .filter((group) => group.items.length > 0);

  useEffect(() => {
    // Radix focuses the first focusable element (the scope dropdown); pull
    // focus onto the query input once the dialog content is mounted.
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  return (
    <Command
      filter={paletteFilter}
      className="[&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group]]:px-2 [&_[cmdk-item]]:px-3 [&_[cmdk-item]]:py-2"
    >
      {/* Same pill as the topbar field, so the dialog reads as the expanded search. */}
      <div className="p-4">
        <MorphDialogShared
          id="search-pill"
          className="h-10 border border-line bg-surface"
          innerClassName="flex items-center pr-1.5"
          style={{ borderRadius: 12 }}
        >
          <ScopeDropdown
            scopeLabel={scopeLabel}
            onScopeChange={onScopeChange}
            className="rounded-l-xl"
          />
          <div
            className="flex h-full min-w-0 flex-1 items-center gap-2 px-3"
            onClick={() => inputRef.current?.focus()}
          >
            <IconSearchLg className="size-5 shrink-0 text-label-tertiary" />
            <CommandPrimitive.Input
              ref={inputRef}
              value={query}
              onValueChange={setQuery}
              placeholder={placeholder}
              className="h-full min-w-0 flex-1 bg-transparent text-sm font-medium text-label outline-none placeholder:text-label-tertiary"
            />
          </div>
        </MorphDialogShared>
      </div>
      <CommandList className="scrollbar-hide">
        <CommandEmpty>No results found.</CommandEmpty>
        {listedGroups.map((group, index) => (
          <Fragment key={group.heading}>
            {index > 0 ? <CommandSeparator /> : null}
            <CommandGroup heading={group.heading}>
              {group.items.map((item) => (
                <CommandItem
                  key={`${group.heading}:${item.label}`}
                  // Two groups carry a "Templates", a "Tickets"…: the group in the
                  // value keeps them apart, and makes an entry found by its group.
                  value={`${group.heading} ${item.label}`}
                  keywords={item.keywords}
                  onSelect={() => onSelectNav(item)}
                >
                  <item.icon size={16} className="opacity-60" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.locked ? (
                    <IconLock01
                      className="ml-auto size-4 shrink-0 text-label-tertiary"
                      aria-label="Not in your plan"
                    />
                  ) : null}
                </CommandItem>
              ))}
            </CommandGroup>
          </Fragment>
        ))}
        {searchGroups.map((group) => {
          const Icon = SEARCH_TYPE_ICONS[group.type];
          return (
            <Fragment key={`search-${group.type}`}>
              <CommandSeparator />
              <CommandGroup heading={group.heading}>
                {group.items.map((item) => (
                  <CommandItem
                    key={`${item.type}:${item.uuid}`}
                    value={`${SEARCH_RESULT_VALUE_PREFIX}${item.type}:${item.uuid}`}
                    onSelect={() => onSelectSearchResult(item)}
                  >
                    <Icon size={16} className="opacity-60" aria-hidden="true" />
                    <HighlightedLabel label={item.label} query={query} />
                    {showCompany && item.company !== undefined ? (
                      <CompanyBadge
                        company={item.company}
                        className="ml-auto max-w-[45%] shrink-0"
                      />
                    ) : null}
                  </CommandItem>
                ))}
              </CommandGroup>
            </Fragment>
          );
        })}
      </CommandList>
    </Command>
  );
}

export type CommandPaletteProps = {
  onReportBug?: () => void;
  className?: string;
};

export function CommandPalette({ onReportBug, className }: CommandPaletteProps) {
  const { open, setOpen, runCommand } = useCommandPalette();
  const [scope, setScope] = useState<string>(ALL_SCOPE);
  const router = useScopedRouter();
  const scopeKey = useScopeKeyOptional();
  const detailOpeners = useEntityDetailUrlOpeners();
  const granted = usePermissions();

  const searchTypes = (SCOPE_SEARCH_TYPES[scope] ?? []).filter(
    (type) =>
      hasAnyPermission(granted, [SEARCH_TYPE_PERMISSIONS[type]]) &&
      // A result the palette could only open onto the parked page (BAC-429).
      (type !== "dispatcher" || DISPATCHER_PAGE_ENABLED),
  );

  const scopeLabel =
    scope === ALL_SCOPE
      ? "All"
      : (PALETTE_GROUPS.find((g) => g.heading === scope)?.heading ?? "All");
  const placeholder = scope === ALL_SCOPE ? "Search..." : `Search in ${scopeLabel}...`;

  const featureAccess = useFeatureAccessLookup();
  const visibleGroups = PALETTE_GROUPS.map((group) => ({
    ...group,
    items: filterByFeatures(
      group.items.filter(
        (item) =>
          (item.action !== "report-bug" || Boolean(onReportBug)) &&
          hasAnyPermission(granted, item.requiredPermissions),
      ),
      featureAccess,
    ),
  })).filter((group) => group.items.length > 0 && (scope === ALL_SCOPE || group.heading === scope));

  const handleSelect = (item: PaletteItem) => {
    runCommand(() => {
      if (item.action === "report-bug") onReportBug?.();
      else if (item.action === "support") openSupportChat();
      else if (item.href) window.open(item.href, "_blank");
      else if (item.path) router.push(item.path);
      else if (item.tenantPath) router.push(item.tenantPath);
    });
  };

  const handleSelectSearchResult = (item: GlobalSearchItem) => {
    runCommand(() => {
      switch (item.type) {
        case "load":
          detailOpeners.onOpenLoad(item.uuid);
          break;
        case "driver":
          detailOpeners.onOpenDriver(item.uuid);
          break;
        case "truck":
          detailOpeners.onOpenTruck(item.uuid);
          break;
        case "trailer":
          detailOpeners.onOpenTrailer(item.uuid);
          break;
        case "broker":
          detailOpeners.onOpenBroker(item.uuid);
          break;
        case "place":
          // Places have no entity-detail panel yet — land on the list page.
          router.push("/customers/places");
          break;
        case "vendor":
          detailOpeners.onOpenVendor(item.uuid);
          break;
        case "work_order":
          router.push(`/fleet/work-orders/${item.uuid}`);
          break;
        case "bill":
          // Bill detail routes need the batch uuid — land on the list page.
          router.push("/accounting/bills");
          break;
        case "transaction":
          // Transaction detail is local state on the list page.
          router.push("/accounting/transactions");
          break;
        case "claim":
          router.push(`/safety/claims/${item.uuid}`);
          break;
        case "inspection":
          router.push(`/safety/inspection/${item.uuid}`);
          break;
        case "dispatcher":
          detailOpeners.onOpenDispatcher(item.uuid);
          break;
      }
    });
  };

  return (
    <MorphDialog open={open} onOpenChange={setOpen}>
      <div className={cn("relative w-full max-w-[400px]", className)}>
        <MorphDialogTrigger
          className="h-10 border border-line bg-surface"
          style={{ borderRadius: 12 }}
        >
          <MorphDialogShared
            id="search-pill"
            className="h-full w-full"
            innerClassName="flex items-center pr-1.5"
            style={{ borderRadius: 12 }}
          >
            <ScopeDropdown
              scopeLabel={scopeLabel}
              onScopeChange={setScope}
              className="rounded-l-xl"
            />
            <div className="flex h-full min-w-0 flex-1 items-center gap-2 px-3">
              <IconSearchLg className="size-5 shrink-0 text-label-tertiary" />
              {/* A real input keeps the field's intrinsic width — the topbar container
                  doesn't stretch, so a plain span would collapse the field. */}
              <input
                readOnly
                value=""
                placeholder={placeholder}
                onKeyDown={(event) => {
                  if (event.key === "Enter") setOpen(true);
                }}
                className="h-full min-w-0 flex-1 cursor-pointer bg-transparent text-sm font-medium text-label outline-none placeholder:text-label-tertiary"
                aria-label="Open search"
              />
            </div>
            <ShortcutChip>⌘ K</ShortcutChip>
          </MorphDialogShared>
        </MorphDialogTrigger>
      </div>

      <MorphDialogContainer>
        <MorphDialogContent
          className="w-full max-w-2xl border border-line bg-popover text-popover-foreground shadow-lg"
          style={{ borderRadius: 24 }}
        >
          <PaletteDialogBody
            scopeLabel={scopeLabel}
            placeholder={placeholder}
            onScopeChange={setScope}
            searchTypes={searchTypes}
            scopeKey={scopeKey}
            visibleGroups={visibleGroups}
            onSelectNav={handleSelect}
            onSelectSearchResult={handleSelectSearchResult}
          />
        </MorphDialogContent>
      </MorphDialogContainer>
    </MorphDialog>
  );
}
