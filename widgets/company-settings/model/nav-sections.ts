import type { CompanySettingsSectionSlug } from "@/shared/rbac";
import { filterSettingsNav } from "@/shared/ui/settings-page";
import {
  IconAlertTriangle,
  IconBank,
  IconBankNote01,
  IconBell,
  IconBuilding03,
  IconBuilding07,
  IconCalendar,
  IconClipboard,
  IconClipboardCheck,
  IconClockFastForward,
  IconContainer,
  IconCpuChip01,
  IconCreditCard02,
  IconCurrencyDollar,
  IconCurrencyDollarCircle,
  IconFile05,
  IconFile06,
  IconFolder,
  IconGitMerge,
  IconLightbulb05,
  IconLink03,
  IconMail02,
  IconMarkerPin01,
  IconPercent02,
  IconPhone,
  IconReceiptCheck,
  IconRoute,
  IconSend01,
  IconShield02,
  IconShieldTick,
  IconSignal02,
  IconSpeedometer03,
  IconTag01,
  IconTarget04,
  IconTool01,
  IconUserCheck01,
  IconUserPlus01,
  IconUsers03,
  IconWallet03,
} from "@/shared/ui/icons";

export type CompanySettingsNavItem = {
  slug: CompanySettingsSectionSlug;
  label: string;
  icon: typeof IconFile06;
  /**
   * The page sits behind `RequireSingleCompany` (a per-company singleton):
   * the rail adds the sidebar's "Pick one company" hint while the selection
   * is not one company. The entry stays clickable — the page's card picks one.
   */
  singleCompany?: true;
};

export type CompanySettingsNavSection = {
  title: string;
  items: CompanySettingsNavItem[];
};

/**
 * The Administration rail, grouped into titled sections (Figma 3495:47640).
 * The order of the pages is the key order of
 * `COMPANY_SETTINGS_SECTION_PERMISSIONS` (a test holds the two together) —
 * `resolveCompanySettingsPath` lands on the first page a member may read, and
 * that has to be the first one they see in the rail.
 */
export const COMPANY_SETTINGS_NAV_SECTIONS: CompanySettingsNavSection[] = [
  {
    title: "Organization",
    items: [
      // The mock's rail icon is dataflow-04 (not in our icon set yet) —
      // Building07 stands in until the glyph is added.
      { slug: "organizations", label: "Organizations", icon: IconBuilding07 },
      { slug: "users", label: "Users", icon: IconUsers03 },
      { slug: "departments", label: "Departments", icon: IconBuilding03 },
      { slug: "sites", label: "Sites", icon: IconMarkerPin01 },
      { slug: "billing", label: "Billing", icon: IconCreditCard02 },
    ],
  },
  {
    // ATS configuration (hiring pipeline, forms, sources, boarding templates,
    // referral rewards)
    // — the HR sidebar keeps only the day-to-day surfaces (candidates,
    // boarding runs, contracts…).
    title: "HR settings",
    items: [
      { slug: "hiring-pipeline", label: "Hiring pipeline", icon: IconUserCheck01 },
      { slug: "hiring-rules", label: "Hiring rules", icon: IconClipboardCheck },
      { slug: "hiring-ai-calls", label: "AI calls", icon: IconPhone },
      { slug: "hiring-forms", label: "Hiring forms", icon: IconFile05 },
      { slug: "hiring-sources", label: "Hiring sources", icon: IconTarget04 },
      { slug: "boarding-templates", label: "Boarding templates", icon: IconFile06 },
      { slug: "leave", label: "Leave", icon: IconCalendar, singleCompany: true },
      { slug: "referral-settings", label: "Referral settings", icon: IconUserPlus01 },
    ],
  },
  {
    title: "Safety",
    items: [
      // Hiring, safety and operating score weights — every panel is per company.
      { slug: "scoring", label: "Scoring", icon: IconSpeedometer03, singleCompany: true },
      { slug: "compliance-rules", label: "Compliance rules", icon: IconShieldTick },
      { slug: "claim-stages", label: "Claim settings", icon: IconGitMerge },
      { slug: "safety-events", label: "Safety events & Telegram", icon: IconAlertTriangle },
      { slug: "discipline", label: "Warnings and charges", icon: IconMail02 },
      { slug: "report-returns", label: "Roadside report returns", icon: IconClipboardCheck },
      {
        slug: "inspection-pay-rules",
        label: "Inspection pay rules",
        icon: IconReceiptCheck,
        singleCompany: true,
      },
      {
        slug: "pay-decisions",
        label: "Pay decisions",
        icon: IconCurrencyDollar,
        singleCompany: true,
      },
      { slug: "driver-share", label: "Driver's share", icon: IconShield02, singleCompany: true },
      { slug: "tickets", label: "Tickets", icon: IconReceiptCheck, singleCompany: true },
      { slug: "training", label: "Training", icon: IconLightbulb05, singleCompany: true },
    ],
  },
  {
    title: "Accounting",
    items: [
      {
        slug: "accounting",
        label: "Accounting configuration",
        icon: IconBank,
        singleCompany: true,
      },
      { slug: "factoring", label: "Factoring", icon: IconBankNote01, singleCompany: true },
      { slug: "financial-types", label: "Financial Types", icon: IconPercent02 },
      { slug: "payroll", label: "Payroll Settings", icon: IconWallet03, singleCompany: true },
      { slug: "tariffs-policies", label: "Tariffs & Policies", icon: IconClipboard },
      { slug: "recurring-charges", label: "Recurring Charges", icon: IconCurrencyDollarCircle },
    ],
  },
  {
    // The mock repeats "Accounting" as a placeholder caption for the last two
    // groups; these are the fleet catalogues and the company-wide tools.
    title: "Fleet",
    items: [
      { slug: "asset-types", label: "Asset Types", icon: IconContainer },
      { slug: "procedures", label: "Procedures", icon: IconTool01 },
      { slug: "routing", label: "Routing configuration", icon: IconRoute, singleCompany: true },
      { slug: "yards", label: "Yard checklists", icon: IconClipboardCheck, singleCompany: true },
    ],
  },
  {
    // The backend's refusals in ChatGPT / Claude send admins to "Settings → AI →
    // External assistants" — keep the group and entry names as they are.
    title: "AI",
    items: [{ slug: "external-assistants", label: "External assistants", icon: IconCpuChip01 }],
  },
  {
    title: "General",
    items: [
      { slug: "templates", label: "Templates", icon: IconFile06, singleCompany: true },
      { slug: "tags", label: "Tags", icon: IconTag01 },
      { slug: "integrations", label: "Integrations", icon: IconLink03 },
      { slug: "mail-security", label: "Mail security", icon: IconShield02 },
      { slug: "announcements", label: "Announcements", icon: IconBell },
      // Phone numbers + SIP trunks: provisioned once, then left alone — configuration,
      // not day-to-day AI-agent work, so it lives here rather than under Agents.
      { slug: "telephony", label: "Telephony", icon: IconSignal02 },
      { slug: "telegram", label: "Telegram", icon: IconSend01 },
      { slug: "folder-management", label: "Folder Management", icon: IconFolder },
      { slug: "system-jobs", label: "System jobs", icon: IconClockFastForward },
    ],
  },
];

const ALL_SLUGS: readonly string[] = COMPANY_SETTINGS_NAV_SECTIONS.flatMap((section) =>
  section.items.map((item) => item.slug),
);

export type CompanySettingsSectionValue = CompanySettingsSectionSlug;

export const isCompanySettingsSection = (
  value: string | undefined,
): value is CompanySettingsSectionValue => Boolean(value && ALL_SLUGS.includes(value));

/** The rail narrowed to a typed query — `filterSettingsNav` (shared settings rail). */
export const filterNavSections = filterSettingsNav;
