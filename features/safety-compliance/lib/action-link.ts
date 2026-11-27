import { SOP_LIBRARY_ENABLED } from "@/shared/config/feature-flags";
// The hrefs module alone: the entity barrel pulls the SOP UI (and the app's auth) into this pure module.
import { sopHref } from "@/entities/sop/lib/hrefs";
import type { ComplianceItemRead, ItemAction } from "@/shared/api/generated/models";

/** Detail-page hrefs of the app (`useEntityDetailUrlOpeners`), passed in so this stays pure. */
export interface ComplianceLinkHrefs {
  /** A company-less app path under the tenant (`companyHref`). */
  app: (link: string) => string;
  driver: (uuid: string) => string;
  candidate: (uuid: string) => string;
  issue: (uuid: string) => string;
}

export interface ComplianceLinkTarget {
  href: string;
  /** Off the app (FMCSA registration, plan.ucr.gov): a new tab. */
  external: boolean;
}

/**
 * Link keys that name their record (handoff safety 14 §5): the key, the field
 * carrying the uuid, and the page it opens. The license-holds page opens one
 * notice / disqualification from `?notice=` / `?disqualification=`; the
 * coaching queue opens one coaching from `?assignment=`.
 */
const RECORD_LINKS: ReadonlyArray<{
  key: string;
  field:
    | "conviction_notice_uuid"
    | "disqualification_uuid"
    | "claim_uuid"
    | "training_assignment_uuid"
    | "sop_uuid";
  path: (uuid: string) => string;
}> = [
  {
    key: "open_disqualification",
    field: "disqualification_uuid",
    path: (uuid) =>
      `/safety/license-holds?tab=disqualifications&disqualification=${encodeURIComponent(uuid)}`,
  },
  {
    key: "open_license_action",
    field: "conviction_notice_uuid",
    path: (uuid) => `/safety/license-holds?tab=notices&notice=${encodeURIComponent(uuid)}`,
  },
  {
    key: "open_conviction_notice",
    field: "conviction_notice_uuid",
    path: (uuid) => `/safety/license-holds?tab=notices&notice=${encodeURIComponent(uuid)}`,
  },
  {
    key: "open_injury_claim",
    field: "claim_uuid",
    path: (uuid) => `/safety/claims/${encodeURIComponent(uuid)}`,
  },
  {
    key: "open_coaching",
    field: "training_assignment_uuid",
    path: (uuid) => `/safety/coaching?assignment=${encodeURIComponent(uuid)}`,
  },
  // The SOP library's routes answer 404 while `SOP_LIBRARY_ENABLED` is off: no link then.
  ...(SOP_LIBRARY_ENABLED
    ? [
        {
          key: "open_sop",
          field: "sop_uuid",
          path: (uuid: string) => sopHref(encodeURIComponent(uuid)),
        } as const,
      ]
    : []),
];

const INSPECTION_LINKS = new Set(["mark_repaired", "open_inspection", "open_repairs"]);

/**
 * Fleet › Insurance tab per compliance rule — the fallback for an item's link
 * when the backend sends no `url`: the FMCSA liability watch, the policies,
 * the reporter reports and the unit add / remove notices live there.
 */
const FLEET_INSURANCE_TAB_BY_RULE: Readonly<
  Record<string, "liability" | "notices" | "policies" | "reports">
> = {
  liability_cancellation_filed: "liability",
  liability_filing_missing: "liability",
  no_active_liability: "liability",
  insurance_cancellation: "policies",
  liability_policy_expired: "policies",
  liability_below_minimum: "policies",
  insurance_report_due: "reports",
  unit_not_on_policy: "notices",
  unit_still_on_policy: "notices",
};

/**
 * Where a `link` action goes (handoff 05 "Link targets"); `null` hides it.
 * - `url` from the backend wins — absolute ones open in a new tab, app paths
 *   get the company prefix.
 * - `mark_repaired` / `open_inspection` / `open_repairs` → the inspection the
 *   action names (`inspection_uuid`, `possible_oos_violation`; handoff 14 §0), else the one
 *   the violation is on (`source.inspection_uuid`), where repairs are recorded; a
 *   driver-reported defect (`source.type = "issue"`) has no inspection, so its
 *   "Mark repaired" opens the fleet issue.
 * - `open_pev` → the PEV tab of the driver's original hiring case
 *   (`hiring_case_uuid`; a candidate's uuid is its hiring case's); without one,
 *   the driver's page (the candidate's when the subject is one).
 * - `open_disqualification` / `open_license_action` / `open_conviction_notice`
 *   / `open_injury_claim` / `open_coaching` / `open_sop` → the record their uuid names
 *   (`RECORD_LINKS`); without the uuid, hidden.
 * - otherwise, by `rule_key`: the liability rules (`liability_cancellation_filed`,
 *   `liability_filing_missing`, `no_active_liability`) → Fleet › Insurance
 *   `?tab=liability`; `unit_not_on_policy` / `unit_still_on_policy` →
 *   `?tab=notices`; the policy rules (`insurance_cancellation`,
 *   `liability_policy_expired`, `liability_below_minimum`) → `?tab=policies`;
 *   `insurance_report_due` → `?tab=reports`.
 */
export const resolveComplianceLink = (
  item: Pick<ComplianceItemRead, "source" | "subject"> &
    Partial<Pick<ComplianceItemRead, "rule_key">>,
  action: Pick<ItemAction, "key" | "url"> &
    Partial<
      Pick<
        ItemAction,
        | "hiring_case_uuid"
        | "conviction_notice_uuid"
        | "disqualification_uuid"
        | "claim_uuid"
        | "training_assignment_uuid"
        | "inspection_uuid"
        | "sop_uuid"
      >
    >,
  hrefs: ComplianceLinkHrefs,
): ComplianceLinkTarget | null => {
  if (action.url) {
    const external = /^[a-z][a-z\d+.-]*:/i.test(action.url) || action.url.startsWith("//");
    return { href: external ? action.url : hrefs.app(action.url), external };
  }

  if (INSPECTION_LINKS.has(action.key)) {
    const inspectionUuid = action.inspection_uuid ?? item.source?.inspection_uuid;
    if (inspectionUuid) {
      return {
        href: hrefs.app(`/safety/inspection/${encodeURIComponent(inspectionUuid)}`),
        external: false,
      };
    }
    if (action.key === "mark_repaired" && item.source?.type === "issue") {
      return { href: hrefs.issue(item.source.uuid), external: false };
    }
    return null;
  }

  const recordLink = RECORD_LINKS.find((link) => link.key === action.key);
  if (recordLink) {
    const uuid = action[recordLink.field];
    return uuid ? { href: hrefs.app(recordLink.path(uuid)), external: false } : null;
  }

  if (action.key === "open_pev" && action.hiring_case_uuid) {
    // The candidate href may already carry `?from=` (back-link origin).
    const candidate = hrefs.candidate(action.hiring_case_uuid);
    const separator = candidate.includes("?") ? "&" : "?";
    return { href: `${candidate}${separator}tab=pev`, external: false };
  }

  if (action.key === "open_pev" && item.subject.uuid) {
    if (item.subject.type === "driver") {
      return { href: hrefs.driver(item.subject.uuid), external: false };
    }
    if (item.subject.type === "candidate") {
      return { href: hrefs.candidate(item.subject.uuid), external: false };
    }
  }

  const insuranceTab = item.rule_key ? FLEET_INSURANCE_TAB_BY_RULE[item.rule_key] : undefined;
  if (insuranceTab) {
    return { href: hrefs.app(`/fleet/insurance?tab=${insuranceTab}`), external: false };
  }

  return null;
};
