/**
 * Mock bill fields for local preview — mirrors the actual backend jinja
 * source (`jinja_templates/acc/bill/bill_{1,2,3}.html`) field-for-field. All
 * three variants render the same context, so one shared mock backs all three.
 */

export const MOCK_BILL_CONTEXT = {
  carrier_logo_url: "",
  carrier_name: "Acme Logistics LLC",
  carrier_address_html: "123 Fleet Rd<br>Dallas, TX 75201",
  bill_number: "BILL-20491",
  vendor_name: "Owner-Op Fleet Services LLC",
  vendor_sub: "Owner-operator vendor",
  bill_subtitle: "Weekly settlement bill",
  bill_date: "May 8, 2026",
  period_start: "May 1, 2026",
  period_end: "May 7, 2026",
  trucks_count: 4,
  drivers_count: 5,
  trips_count: 11,
  total_gross: "$18,420.00",
  total_deductions: "$1,860.00",
  total_deductions_neg: "-$1,860.00",
  total_net: "$16,560.00",
  line_items_total: "$18,420.00",
  deductions_total: "$1,860.00",
  balances_total: "$240.00",
} as const;

export type BillLineItemMock = {
  nature_label?: string;
  description: string;
  quantity?: string;
  rate?: string;
  total: string;
  negative?: boolean;
};

export const MOCK_BILL_LINE_ITEMS: BillLineItemMock[] = [
  {
    nature_label: "Settlement",
    description: "Weekly driver settlements (5 drivers)",
    quantity: "5",
    rate: "—",
    total: "$18,420.00",
  },
];

export type BillDeductionMock = {
  deduction_type: string;
  description?: string;
  quantity?: string;
  rate?: string;
  total: string;
};

export const MOCK_BILL_DEDUCTIONS: BillDeductionMock[] = [
  {
    deduction_type: "Insurance",
    description: "Cargo insurance program",
    quantity: "5",
    total: "$600.00",
  },
  { deduction_type: "Fuel advance", description: "Fuel card recovery", total: "$1,260.00" },
];

export type BillBalanceMock = { type_name: string; description?: string; total: string };

export const MOCK_BILL_BALANCES: BillBalanceMock[] = [
  { type_name: "Escrow", description: "Escrow reserve top-up", total: "$240.00" },
];

export type BillLoadMock = {
  load_number: string;
  pickup?: string;
  delivery?: string;
  del_date?: string;
  loaded_mi?: string;
  empty_mi?: string;
  total_mi?: string;
  gross: string;
  pay: string;
};

export type BillSettlementMock = {
  driver_name: string;
  settlement_number: string;
  unit_number: string;
  loads: BillLoadMock[];
  loaded_mi_total: string;
  empty_mi_total: string;
  total_mi_total: string;
  gross_total: string;
  pay_total: string;
};

export const MOCK_BILL_SETTLEMENTS: BillSettlementMock[] = [
  {
    driver_name: "Marcus Webb",
    settlement_number: "STMT-20491",
    unit_number: "TRK-118",
    loads: [
      {
        load_number: "LD-88421",
        pickup: "Houston, TX",
        delivery: "Austin, TX",
        del_date: "May 3, 2026",
        loaded_mi: "612",
        empty_mi: "38",
        total_mi: "650",
        gross: "$2,150.00",
        pay: "$1,892.00",
      },
      {
        load_number: "LD-88477",
        pickup: "Austin, TX",
        delivery: "San Antonio, TX",
        loaded_mi: "1,120",
        empty_mi: "72",
        total_mi: "1,192",
        gross: "$2,600.00",
        pay: "$2,228.00",
      },
    ],
    loaded_mi_total: "1,732",
    empty_mi_total: "110",
    total_mi_total: "1,842",
    gross_total: "$4,750.00",
    pay_total: "$4,120.00",
  },
];
