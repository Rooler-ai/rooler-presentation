import type { OutlookSnapshot, SmsOutlook } from "@/shared/api/generated/models";

const denominators = {
  driver_inspections_tw: 6,
  vehicle_inspections_tw: 3,
  cs_inspections_tw: 6,
  hm_inspections_tw: 0,
  avg_power_units: 17.33,
  utilization_factor: 1.2178,
  power_units: 18,
  vmt: 1890000,
};

const snap = (date: string, measures: OutlookSnapshot["measures"]): OutlookSnapshot => ({
  date,
  kind: date === "2026-10-20" ? "now" : "snapshot",
  measures,
  numerators: {},
  denominators,
});

/** A trimmed handoff-09 response: Now + 3 snapshots (today 2026-10-20). */
export const outlookFixture = (over: Partial<SmsOutlook> = {}): SmsOutlook => ({
  today: "2026-10-20",
  last_snapshot_date: "2026-09-26",
  months: 3,
  methodology_version: "3.21",
  methodology_date: "2026-06-01",
  basics: [
    { key: "UD", name: "Unsafe Driving", threshold: 65, denominator: "power_units", shown: true },
    {
      key: "HOS",
      name: "Hours-of-Service Compliance",
      threshold: 65,
      denominator: "driver_inspections",
      shown: true,
    },
    {
      key: "VM",
      name: "Vehicle Maintenance",
      threshold: 80,
      denominator: "vehicle_inspections",
      shown: true,
    },
    {
      key: "DF",
      name: "Driver Fitness",
      threshold: 80,
      denominator: "driver_inspections",
      shown: true,
    },
    {
      key: "HM",
      name: "Hazardous Materials",
      threshold: 80,
      denominator: "hm_inspections",
      shown: false,
    },
  ],
  segment: "combination",
  assumptions: { clean_inspections_per_month: 1, power_units: 18, assume_won: [] },
  snapshots: [
    snap("2026-10-20", { UD: 0.99, HOS: 2.5, VM: 12, DF: 0 }),
    snap("2026-11-26", { UD: 0.99, HOS: 2.1, VM: 12.4, DF: 0 }),
    snap("2026-12-26", { UD: 0.66, HOS: 2.1, VM: 11, DF: 0 }),
    snap("2027-01-26", { UD: 0.66, HOS: 1.8, VM: 10.5, DF: 0 }),
  ],
  baseline: [
    snap("2026-10-20", { UD: 0.99, HOS: 2.5, VM: 12, DF: 0 }),
    snap("2026-11-26", { UD: 0.99, HOS: 2.6, VM: 13, DF: 0 }),
    snap("2026-12-26", { UD: 0.66, HOS: 2.7, VM: 12.5, DF: 0 }),
    snap("2027-01-26", { UD: 0.66, HOS: 2.8, VM: 12.2, DF: 0 }),
  ],
  events: [
    {
      date: "2026-11-15",
      snapshot_date: "2026-11-26",
      basic: null,
      kind: "assumed_inspections",
      subject: "inspection",
      params: { count: 1, level: "level_2", basics: ["HOS", "VM", "DF", "CS"] },
    },
    {
      date: "2026-11-26",
      snapshot_date: "2026-11-26",
      basic: "HOS",
      kind: "expected_on_fmcsa",
      subject: "inspection",
      params: {
        inspection_date: "2026-10-17",
        report_number: "TN1012",
        state: "TN",
        driver: { uuid: "d", full_name: "Carlos Ruiz" },
        codes: ["395.8(a)"],
        points: 3,
      },
    },
    {
      date: "2026-12-08",
      snapshot_date: "2026-12-26",
      basic: "UD",
      kind: "weight_drop",
      subject: "violation",
      params: {
        inspection_date: "2026-06-10",
        report_number: "TN1008",
        state: "TN",
        driver: { uuid: "v", full_name: "Victor Lane" },
        codes: ["392.2-SLLS3"],
        weight_from: 3,
        weight_to: 2,
      },
    },
    {
      date: "2026-12-15",
      snapshot_date: "2026-12-26",
      basic: null,
      kind: "assumed_inspections",
      subject: "inspection",
      params: { count: 1, level: "level_2", basics: ["HOS", "VM", "DF", "CS"] },
    },
  ],
  defaults: {
    clean_inspections_per_month: 1,
    power_units: 18,
    power_units_source: "history",
    avg_power_units: 17.33,
    avg_days_to_decision: 45,
    disputes: [],
  },
  fmcsa_published: {
    snapshot_date: "2026-09-26",
    methodology_version: "3.21",
    measures: { UD: 1.2, HOS: 2.5, VM: 3.1, DF: 0, CS: 0 },
    differs: { UD: true, HOS: false, VM: true, DF: false, CS: false },
  },
  ...over,
});
