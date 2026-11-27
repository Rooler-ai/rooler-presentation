# `accounting/ap` — Accounts Payable (driver payroll, AP V2)

Driver payroll/settlements. Mirrors the `accounting/ar` feature conventions.
Backend: orval-generated `accounting/ap/*` tags + `accounting/settings/*`.

## Domain

```
Payroll Run (pay period)            status: pending→reviewed→paid (reversible step by step; no voided —
  │                                          cancelling = walk back to pending and delete)
  └─ Driver Payroll Line (settlement / statement, per driver)   status: unsettled→settled (`/recall` walks back)
       ├─ Load lines            (trips attached)
       ├─ Charge lines          (money charged FROM the driver: advance / recurring / penalty / other)
       ├─ Pay lines             (money paid TO the driver: bonus / reimbursement / other)
       ├─ Fuel / toll           (company-wide transactions for the driver + a date window, bulk-charged)
       ├─ Accessory lines       (top-level per load+driver; include/exclude into the settlement)
       └─ Submission            (sent to the driver; disputes raised on it are resolved here)

Balance (per driver or vendor, e.g. advance/loan)   status: open↔closed
  └─ Installments               the repayment / accrual schedule (optional); applied through a
                                charge line (collected) or a pay line (handed back)
```

Balances are surfaced both as their own pages (`accounting/balances`, Driver / Vendor
tabs) and as the **Balances** tab inside the settlement detail.

## Routes (separate pages, not drawers)

The section is **Drivers payable** in the app (sidebar, page title, command
palette); the address and the code keep its former name, Accounts payable. The
office staff's pay is a separate sidebar page, **Employees payable**
(`…/accounting/employees-payable`, `features/accounting/employee-pay`).

`accounts-payable` has no page of its own — all links go to `/runs`. (No HTTP
redirect; the bare root is simply never linked.)

- `…/accounts-payable/runs` — `ApPayableTabs`: **Batches** (`PayrollRunsTable`) / **Statements** (`RunSettlementsTable` across runs) / **Salary report** (`?tab=report`) / **Salary payout** (`?tab=payout`) — the driver salary report's two views from `features/reports-driver-salary`, for a holder of `report:read`, dates picked with `DateRangePicker`; the old `?tab=report&report_view=payout` still opens Salary payout. Their caches are keyed by `driverSalaryKeys` (`@/entities/driver-salary`), which this feature's run and settlement writes refresh.
- `…/accounts-payable/runs/new` — create run wizard (`CreatePayrollRunView`)
- `…/accounts-payable/runs/[runUuid]` — run detail: totals, status transitions, settlements table, **Add drivers** (the `CreatePayrollRunView` picker with `target: add-to-run` — same tabs/filters/columns as `/runs/new`)
- `…/accounts-payable/runs/[runUuid]/settlements/[dplUuid]` — settlement detail: totals, settle / recall, lock, send, PDF, **child-line tabs** (Summary / Trips / Charges / Recurring / Pay / Fuel / Toll / Accessories / Balances)
- `…/accounting/balances` (`?tab=driver|vendor`) + `…/balances/driver/[driverUuid]`, `…/balances/vendor/[vendorUuid]`, `…/balances/[balanceUuid]` — balances by driver / vendor + detail (CRUD + open/close lifecycle + installment schedule)

Config lives under `company-settings` (separate features, consumed by AP):
`recurring-charges` (`features/accounting/recurring-charges`), `tariffs-policies`
(`features/accounting/charge-tariffs`, `accessorial-policies`), `payroll`
(`features/accounting/payroll-settings`); driver contracts are HR
(`features/hr-driver-contracts`).

## Status

All phases shipped: runs, settlements (lifecycle, lock, PDF, send / disputes), child-line
CRUD for every section, recurring charges, balances (driver + vendor) and their
installment schedules (`api/ap-installments.ts`, `BalanceInstallmentsPanel`,
`AddInstallmentPanel`). Child lines are editable only while the run is `pending`, the
settlement is not locked and the user may manage payroll.

## Run-level vs settlement-level actions

- **Add driver** → run level (`POST /payroll-runs/{run}/drivers`, `useAddDriversToPayrollRunMutation`); creates a new settlement. Only on a **pending** run.
- **Attach trip** → settlement level (`POST /driver-payroll-lines/{dpl}/load-lines`), in the Trips tab.

## Adding a child-line section

`SettlementLineItems` (`ui/settlement-line-items/settlement-line-items.tsx`) composes the
tabs; each section is its own `*-section.tsx` + hooks file + model, behind the
`SettlementLineSectionProps` contract (`dplUuid, driverUuid, payrollRunUuid, editable`).
The root `index.ts` and `ui/settlement-line-items/index.ts` re-export with `export *`, so a
new section adds its exports in its own files.

- Sections must hide add/edit/delete when `editable` is false.
- After any mutation, invalidate the line list key **and** the parent settlement + run totals.
- Forms = react-hook-form + Zod (reference: `ui/settlement-line-items/charge-line-form-dialog.tsx`).
