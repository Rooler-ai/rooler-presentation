/**
 * Mock statement fields for local preview — mirrors the actual backend jinja
 * source (`jinja_templates/acc/statement/statement_{1,2,3}.html`)
 * field-for-field. All three variants render the same context
 * (`build_driver_statement_context()`), so one shared mock backs all three.
 */

export const MOCK_STATEMENT_CONTEXT = {
  doc_title: "Driver Settlement",
  company: {
    logo_url: "",
    name: "Acme Logistics LLC",
    address_html: "123 Fleet Rd<br>Dallas, TX 75201",
    phone: "+1 555 0100",
    email: "billing@acme.example",
  },
  statement: {
    number: "STMT-20491",
    period: "May 1 – May 7, 2026",
    run_reference: "PR-2026-19",
    status: "Paid",
    contract_type: "Percent 88%",
    rate: "88%",
  },
  generated_at: "May 8, 2026",
  driver: {
    name: "Marcus Webb",
    phone: "+1 555 0182",
    secondary_phone: "+1 555 0199",
    email: "marcus.webb@example.com",
  },
  totals: {
    trip_gross: "$4,120.00",
    pays: "$150.00",
    gross: "$4,270.00",
    trips: 3,
    miles: "1,842",
    loaded_miles: "1,732",
    empty_miles: "110",
    charges: "$320.00",
    net: "$3,950.00",
  },
} as const;

export type StatementLoadMock = {
  load_number: string;
  /** The trip's ends — their own PU / DEL columns since the lane line was dropped. */
  origin: string;
  destination: string;
  pickup_date?: string;
  delivery_date?: string;
  notes?: string;
  contract_type?: string;
  rate?: string;
  rate_detail?: string;
  loaded_miles: string;
  empty_miles: string;
  total_miles: string;
  gross_rate: string;
  driver_pay: string;
};

export const MOCK_STATEMENT_LOADS: StatementLoadMock[] = [
  {
    load_number: "LD-88421",
    origin: "Houston, TX",
    destination: "Austin, TX",
    pickup_date: "May 1",
    delivery_date: "May 2",
    contract_type: "percent_88",
    rate: "88%",
    rate_detail: "$0.88/mi × 612 loaded",
    loaded_miles: "612",
    empty_miles: "38",
    total_miles: "650",
    gross_rate: "$2,150.00",
    driver_pay: "$1,892.00",
  },
  {
    load_number: "LD-88477",
    origin: "Austin, TX",
    destination: "San Antonio, TX",
    pickup_date: "May 4",
    delivery_date: "May 6",
    // No per-load contract override — falls back to `statement.contract_type` / `.rate`.
    loaded_miles: "1,120",
    empty_miles: "72",
    total_miles: "1,192",
    gross_rate: "$2,600.00",
    driver_pay: "$2,228.00",
  },
];

export type StatementPayMock = {
  type: string;
  detail?: string;
  description: string;
  amount: string;
};

export const MOCK_STATEMENT_PAYS: StatementPayMock[] = [
  { type: "Bonus", description: "On-time performance bonus", amount: "$150.00" },
];

export type StatementChargeMock = {
  type: string;
  detail?: string;
  description: string;
  notes?: string;
  amount: string;
};

export const MOCK_STATEMENT_CHARGES: StatementChargeMock[] = [
  { type: "Recurring", description: "Cargo insurance", amount: "$120.00" },
  { type: "Fuel", description: "Fuel card advance", notes: "Card ending 4471", amount: "$200.00" },
];

/**
 * Which of the optional trip columns the renderer keeps, decided once per
 * statement from the load lines' rate types
 * (`payroll_renderer.py::_trip_columns`): all-CPM drops Gross and Total miles,
 * all-percentage drops the loaded / empty split, and a mixed or unknown
 * statement — this mock — shows everything.
 *
 * `trip_col_count` is the "no loads" row's colspan: Load, PU, DEL,
 * Contract/rate and Driver pay, plus whichever optional columns survive.
 */
export const MOCK_STATEMENT_COLUMNS = {
  show_split_miles: true,
  show_total_miles: true,
  show_gross: true,
  trip_col_count: 9,
} as const;
