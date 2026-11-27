import type { CitationAction, CitationRead } from "@/shared/api/generated/models";

/**
 * A ticket's buttons come only from its `actions[]` (handoff 14 §1): the
 * frontend shows what the server listed and nothing else — it never decides
 * that a ticket "should" have a result button. These are the keys this client
 * knows how to draw; an unknown key is skipped rather than guessed at.
 */
export const CITATION_ACTION_KEYS = [
  "edit",
  "record_result",
  "correct_conviction_call",
  "decide_seriousness",
  "not_a_duplicate",
  "confirm_on_mvr",
  "answer_license_action",
  "open_court_track",
  "delete",
  "charge_driver",
] as const;

export type CitationActionKey = (typeof CITATION_ACTION_KEYS)[number];

export const isCitationActionKey = (value: string): value is CitationActionKey =>
  (CITATION_ACTION_KEYS as readonly string[]).includes(value);

/** The permissions the viewer holds — a second gate over the server's list. */
export interface CitationActionPermissions {
  /** `citation:manage` */
  canManage: boolean;
  /** `pay_decision:approve` — "Charge the fine to the driver". */
  canApprovePay: boolean;
  /**
   * `dataqs:write` — "Open the court track": New dispute and the court-track
   * link (`PUT /safety/disputes/{uuid}/court`) need it on top of `citation:manage`.
   */
  canWriteDataqs?: boolean;
}

const needsPayApproval = (key: CitationActionKey): boolean => key === "charge_driver";

/**
 * The ticket's actions this viewer may use, keyed by action, each with the
 * server's own label. Known keys only; `charge_driver` needs
 * `pay_decision:approve`, `open_court_track` `citation:manage` + `dataqs:write`,
 * every other key `citation:manage`.
 */
export function citationActionMap(
  citation: Pick<CitationRead, "actions">,
  permissions: CitationActionPermissions,
): ReadonlyMap<CitationActionKey, CitationAction> {
  const map = new Map<CitationActionKey, CitationAction>();
  for (const action of citation.actions ?? []) {
    if (!isCitationActionKey(action.action)) continue;
    const allowed = needsPayApproval(action.action)
      ? permissions.canApprovePay
      : action.action === "open_court_track"
        ? permissions.canManage && Boolean(permissions.canWriteDataqs)
        : permissions.canManage;
    if (allowed && !map.has(action.action)) map.set(action.action, action);
  }
  return map;
}

/**
 * Where an action is drawn on the ticket's page:
 * - `banner` — the "Needs review" checks over Main (a possible duplicate, a
 *   charge the owner must classify, a masked deferral to confirm on the MVR,
 *   an unanswered license-action question);
 * - `header` — the page header's buttons, primary first;
 * - `menu` — the header's overflow (destructive or rare);
 * - `section` — inside the panel it belongs to ("Charge the fine to the
 *   driver" opens the Driver charges panel).
 */
export type CitationActionPlacement = "banner" | "header" | "menu" | "section";

export const CITATION_ACTION_PLACEMENT: Record<CitationActionKey, CitationActionPlacement> = {
  not_a_duplicate: "banner",
  decide_seriousness: "banner",
  confirm_on_mvr: "banner",
  answer_license_action: "banner",
  record_result: "header",
  edit: "header",
  correct_conviction_call: "header",
  open_court_track: "header",
  charge_driver: "section",
  delete: "menu",
};

/** The header's button order: the next step first, Edit after it. */
const HEADER_ORDER: readonly CitationActionKey[] = [
  "record_result",
  "open_court_track",
  "correct_conviction_call",
  "edit",
];

/** The header buttons of a ticket, in order, from its allowed actions. */
export function citationHeaderActions(
  actions: ReadonlyMap<CitationActionKey, CitationAction>,
): CitationAction[] {
  return HEADER_ORDER.flatMap((key) => {
    const action = actions.get(key);
    return action ? [action] : [];
  });
}

/** The header's overflow items (Delete). */
export function citationMenuActions(
  actions: ReadonlyMap<CitationActionKey, CitationAction>,
): CitationAction[] {
  return CITATION_ACTION_KEYS.filter((key) => CITATION_ACTION_PLACEMENT[key] === "menu").flatMap(
    (key) => {
      const action = actions.get(key);
      return action ? [action] : [];
    },
  );
}
