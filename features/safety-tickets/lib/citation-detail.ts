import type { SafetyTone } from "@/entities/safety";
import type { CitationRead } from "@/shared/api/generated/models";
import { formatDate, formatDateTime, formatMoney } from "@/shared/lib/format";

import { courtZoneLabel, formatCourtAt } from "./court-time";
import {
  disqKindLabel,
  disqTableLabel,
  disputeHref,
  driverHref,
  handledByLabel,
  handlingLabel,
  inspectionHref,
  offenseKindLabel,
  outcomeLabel,
  outcomeTone,
  paidByLabel,
  seriousKindLabel,
  seriousnessLabel,
  seriousnessTone,
  sourceLabel,
  ticketHref,
  truckHref,
  whereText,
} from "./citation-display";

/** One "label: value" line of a ticket panel; `href` makes the value a link. */
export interface TicketRow {
  label: string;
  value: string;
  href?: string | null;
  tone?: SafetyTone | null;
}

const row = (
  label: string,
  value: string | null | undefined,
  extra: Partial<TicketRow> = {},
): TicketRow[] => (value ? [{ label, value, ...extra }] : []);

/** The top strip: when, where, the charge and the fine. */
export function ticketFacts(citation: CitationRead): { label: string; value: string }[] {
  const charge = [citation.offense_text, offenseKindLabel(citation.offense_kind)]
    .filter(Boolean)
    .join(" · ");
  return [
    { label: "Offense date", value: formatDate(citation.issued_on) },
    { label: "Where", value: whereText(citation) || "—" },
    {
      label: "Charge",
      value:
        citation.speed_over_mph != null
          ? `${charge || "Speeding"} · ${citation.speed_over_mph} mph over`
          : charge || "—",
    },
    { label: "Fine", value: citation.amount ? formatMoney(citation.amount) : "—" },
  ];
}

/** Court and handling: the court, its date, plead by, who handles it, the court track. */
export function ticketCourtRows(citation: CitationRead): TicketRow[] {
  return [
    ...row("Handling", handlingLabel(citation.handling)),
    ...row("Handled by", handledByLabel(citation.handled_by)),
    ...row("Legal plan", citation.legal_plan_vendor?.name),
    ...row("Case number", citation.legal_plan_case_number),
    ...row("Attorney", citation.attorney?.name),
    ...row("Plead by", citation.response_due_on ? formatDate(citation.response_due_on) : null),
    ...row("Court", citation.court_name),
    ...row("Court phone", citation.court_phone),
    ...row(
      "Court date",
      citation.court_at ? formatCourtAt(citation.court_at, citation.court_timezone) : null,
    ),
    ...row(
      "Court time zone",
      citation.court_timezone
        ? courtZoneLabel(citation.court_timezone)
        : citation.court_at
          ? "Not set: pick it in Edit"
          : null,
      citation.court_timezone ? {} : { tone: "attention" },
    ),
    ...(citation.court
      ? [
          {
            label: "Court track",
            value: citation.court.dispute_number,
            href: disputeHref(citation.court.dispute_uuid),
          },
          ...row("Lawyer", citation.court.lawyer_name),
          ...row(
            "Payment",
            citation.court.payment_hold ? "On hold while the court track is open" : null,
            { tone: "warning" },
          ),
        ]
      : []),
    // A fought ticket with no inspection can't get a court track: tracks open
    // from an inspection violation (backend reply, item 12).
    ...row(
      "Court track",
      citation.handling === "fight" && !citation.court && !citation.inspection
        ? "Court tracks open from an inspection violation. This ticket has none, so keep the court date and result here."
        : null,
      { tone: "muted" },
    ),
  ];
}

/** The result and what it means for 383.5 / 383.51 — the server's words, as sent. */
export function ticketResultRows(citation: CitationRead): TicketRow[] {
  const decidedBy = citation.seriousness_decided_by?.name;
  return [
    { label: "Result", value: outcomeLabel(citation.outcome), tone: outcomeTone(citation.outcome) },
    ...row("Result date", citation.outcome_on ? formatDate(citation.outcome_on) : null),
    ...row(
      "Reduced to",
      citation.outcome === "reduced"
        ? [citation.reduced_to_text, offenseKindLabel(citation.reduced_to_kind)]
            .filter(Boolean)
            .join(" · ") || null
        : null,
    ),
    {
      label: "Conviction",
      value: `${citation.counts_as_conviction ? "Counts as a conviction" : "Not a conviction"}${
        citation.conviction_corrected ? " (corrected)" : ""
      }`,
      tone: citation.counts_as_conviction ? "danger" : null,
    },
    ...row(
      "Why corrected",
      citation.conviction_corrected ? citation.conviction_override_reason : null,
    ),
    {
      label: "Seriousness",
      value: [seriousnessLabel(citation.seriousness), seriousKindLabel(citation.serious_kind)]
        .filter(Boolean)
        .join(" · "),
      tone: seriousnessTone(citation.seriousness),
    },
    ...row("Decided by", decidedBy),
    ...row("In a commercial vehicle", citation.in_cmv ? null : "No, a personal vehicle"),
    ...row(
      "License action",
      citation.in_cmv
        ? null
        : citation.led_to_license_action == null
          ? "Not known"
          : citation.led_to_license_action
            ? "Led to a suspension, revocation or cancellation"
            : "None",
      citation.in_cmv || citation.led_to_license_action != null ? {} : { tone: "attention" },
    ),
    ...row(
      "Counted as",
      citation.masked
        ? "A conviction of the original charge: traffic school or a deferral doesn't hide it for a CDL or CLP holder. Confirm on the next MVR."
        : null,
      { tone: "warning" },
    ),
    ...row("Disqualifying offense", disqKindLabel(citation.disq_kind), { tone: "danger" }),
    ...row("383.51 table", disqTableLabel(citation.disq_table)),
    ...row("Out-of-service order", citation.oos_order_violated ? "Violated" : null, {
      tone: "danger",
    }),
    ...row("Placarded hazmat", citation.hazmat_placarded ? "Yes" : null),
    ...row("16 or more passengers", citation.passenger_cmv ? "Yes" : null),
    ...row("Fine paid", citation.fine_paid_amount ? formatMoney(citation.fine_paid_amount) : null),
    ...row(
      "Court costs paid",
      citation.costs_paid_amount ? formatMoney(citation.costs_paid_amount) : null,
    ),
    ...row("Paid by", paidByLabel(citation.paid_by)),
  ];
}

/** The rail's Ticket info: who, which truck and inspection, where it came from. */
export function ticketInfoRows(
  citation: CitationRead,
  { showCompany }: { showCompany: boolean },
): TicketRow[] {
  return [
    ...(showCompany ? row("Company", citation.company?.name) : []),
    ...row("Driver", citation.driver?.name, {
      href: citation.driver ? driverHref(citation.driver.uuid) : null,
    }),
    ...row("Truck", citation.truck?.name, {
      href: citation.truck ? truckHref(citation.truck.uuid) : null,
    }),
    ...row("Inspection", citation.inspection?.name, {
      href: citation.inspection ? inspectionHref(citation.inspection.uuid) : null,
    }),
    ...row("Owner", citation.owner?.name ?? "Unassigned"),
    ...row("Ticket number", citation.citation_number),
    // The MVR showed a different offense: the MVR's wording won (counsel).
    ...row("First recorded as", citation.original_offense_text),

    ...row(
      "Source",
      [sourceLabel(citation.source), citation.imported ? "imported" : null]
        .filter(Boolean)
        .join(", "),
    ),
    ...row(
      "Reported by the driver",
      citation.reported_by_driver_at ? formatDateTime(citation.reported_by_driver_at) : null,
    ),
    ...row("Same stop as", citation.same_stop_as_uuid ? "Another ticket" : null, {
      href: citation.same_stop_as_uuid ? ticketHref(citation.same_stop_as_uuid) : null,
    }),
    ...row("Entered", formatDate(citation.created_at)),
  ];
}
