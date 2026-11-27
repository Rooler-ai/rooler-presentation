/**
 * Mock invoice fields for local preview — mirrors the actual backend jinja
 * source (`jinja_templates/acc/invoice/invoice_{1,2,3}.html`) field-for-field.
 * All three variants render the same render-time context (same layout data,
 * different design), so one shared mock backs all three previews.
 */

export type InvoiceTripStopMock = {
  indicator_class?: string;
  stop_num_class?: string;
  indicator?: string;
  name?: string;
  address_html?: string;
  appt_time_html?: string;
  equipment?: string;
  /** Optional per-stop reference, rendered only when supplied. */
  appt_ref?: string;
};

export type InvoiceFeeLineMock = { name: string; type?: string; amount: string };

/**
 * `appt_ref` is populated on one stop and omitted on the other to demo the
 * "optional key — rendered only when supplied" behaviour each template's own
 * header comment documents.
 */
export const MOCK_INVOICE_CONTEXT = {
  carrier_name: "Acme Logistics LLC",
  // Plain-escaped in the template (`{{ carrier_address }}<br>`), unlike the
  // `*_address_html` fields below — no embedded markup here.
  carrier_address: "123 Fleet Rd, Dallas, TX 75201",
  // The template prepends its own "MC " label (`MC {{ carrier_mc }}`).
  carrier_mc: "482910",
  carrier_phone: "+1 555 0100",
  carrier_email: "billing@acme.example",
  carrier_logo_url: "",
  invoice_number: "INV-20491",
  invoice_date: "May 6, 2026",
  invoice_due_date: "Jun 5, 2026",
  invoice_terms: "Net 30",
  invoice_ref: "LD-88421",
  load_number: "",
  invoice_po: "",
  invoice_other: "",
  invoice_status: "Delivered",
  bill_to_name: "Broker Payments Inc.",
  bill_to_address_html: "500 Commerce Ave<br>Chicago, IL 60654",
  remit_to_name: "Acme Billing Department",
  remit_to_address_html: "PO Box 100<br>Dallas, TX 75202",
  hauling_rate: "$3,800.00",
  total_quote: "$4,000.00",
  balance_due: "$4,250.00",
  terms_text:
    "Payment is due according to the terms above. Carrier agrees to standard broker-carrier agreement provisions.",
} as const;

export const MOCK_INVOICE_FEE_LINES: InvoiceFeeLineMock[] = [
  { name: "Detention", type: "Accessorial", amount: "$150.00" },
  { name: "Lumper fee", amount: "$100.00" },
];

export const MOCK_INVOICE_STOPS: InvoiceTripStopMock[] = [
  {
    indicator_class: "pickup",
    indicator: "P",
    name: "Warehouse A — Houston",
    address_html: "100 Industrial Pkwy<br>Houston, TX",
    appt_time_html: "May 7 &mdash; 08:00",
    equipment: "Dry Van",
    appt_ref: "PU-4471",
  },
  {
    indicator_class: "drop",
    indicator: "D",
    name: "DC — Austin",
    address_html: "250 Commerce Blvd<br>Austin, TX",
    appt_time_html: "May 8 &mdash; 14:00",
  },
];
