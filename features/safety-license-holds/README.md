# safety-license-holds

Safety › License holds (`/safety/license-holds`) — the office side of handoff
`docs/guides/safety/handoff/14-tickets-convictions-disqualifications.md` §2
(conviction notices and license actions) and §3 (CDL disqualifications).

## URL contract

Other screens link here (the compliance board's `open_disqualification`,
`open_license_action`, `open_conviction_notice`). Keep it stable —
`model/url-state.ts` owns it:

| Param                                               | Meaning                                 |
| --------------------------------------------------- | --------------------------------------- |
| `disqualification=<uuid>`                           | Opens that disqualification's dialog    |
| `notice=<uuid>`                                     | Opens that notice / license action      |
| `focus=holding\|proof\|likely\|unsigned`            | The list narrowed to one summary card   |
| `type=disqualification\|license_action\|conviction` | The list narrowed to one kind of record |
| `driver_uuid=<uuid>`                                | The list for one driver                 |
| `closed=true`                                       | Also lists the closed records           |

The page was three tabs once. `tab=` and the tabs' filters (`kind`, `unsigned`,
`holding`, `status`) still arrive on older links: they are ignored, and dropped
from the URL on the first change made here (`RETIRED_PARAMS`).

## The page

The shell is the Disputes board's (Figma 6820:88506): the summary cards in one
white panel, the list in another. There are no tabs — what the frame draws as
tabs are the list's quick filters, so a record is never on two lists.

- **Summary cards** (`ui/summary-strip.tsx`), a label over its figure: Holding
  dispatch, Needs proof of reinstatement, Likely to review, Unsigned notices. A
  card is a toggle that narrows the list (`?focus=`).
- **The list** (`ui/holds-table.tsx`): every disqualification and notice that
  holds dispatch or offers a step, the holds first — one list over both
  endpoints; "Show closed" adds the signed, reinstated and cleared ones under
  them. Its columns are the frame's two-line cells with our own data: Driver ·
  What happened (`attentionWhat`: "License suspended by CT" over its period) ·
  Type · Status · Due · Next. The quick filters sit on the left — the type
  (`?type=`), the driver, Show closed — and the search over the loaded rows
  (`matchesSearch`) on the right.
- **Next** (`ui/row-step.tsx`): the record's first step as a button whose form
  opens over the list. The other steps are in the record.
- **Record** in the header is one menu (license action, disqualification); the
  rules are behind "How this works".

There is no summary endpoint: `useLicenseHoldsOverview` reads both lists under
the driver filter only (they come whole, as plain arrays) and
`lib/attention.ts` counts the rows the backend flagged.

## Rules

- **Nothing is computed here.** A row is open because the backend
  says so (`holds_dispatch`, or a non-empty `actions[]`); the cards count the
  backend's flags. The one thing worded locally is how far a due date is
  ("In 5 days") — and "late" there is still the backend's `late`
  (`dueHint`). `stage`, `late`, `needs_proof`,
  `holds_dispatch` (the "Holds dispatch" chip), `due_on`, `review_due_at`,
  `period_label` come from the responses; `lib/license-hold-format.ts` only
  names them (the stage labels are the handoff's suggestions; an `in_effect`
  row with no `to_on` reads "Disqualified for life").
- **Buttons come from `actions[]`** (`recordButtons`) and the endpoint's
  permission: notices `record_paper` (`citation:manage`) and `reinstated`
  (`cdl_disqualification:record`); disqualifications `confirm`, `clear`,
  `release_hold`, `reinstated` (`cdl_disqualification:record`). "Record a
  license action" and "Record a disqualification" (header) need
  `cdl_disqualification:record`. A `no_reinstatement` row never gets
  `reinstated`; the record says why (`NO_REINSTATEMENT_NOTE`).
- **Disqualifications (handoff 14 §0):** every row shows its 383.51 `table`,
  `period_label` (`days` is null for life) and, on a likely row, the
  `federal_minimum_note` and `review_due_at`. `max_days` reads as a range,
  `lifetime` / `no_reinstatement` as a line. The record also shows
  `hold_released_at` / `hold_release_reason`, `reheld_at` / `reheld_reason`, and
  the counted tickets by their number (`citations[].name`, `countedTickets`).
- **Release the hold** (`release_hold`, `POST …/release-hold`, a reason of 10+
  characters): the row stays likely for the MVR or the state's notice.
- **Confirm / record** take "For life" (`lifetime: true`, no `to_on`); record
  also offers "No reinstatement" with it.
- **Reinstated** (`POST …/reinstated`, notice and disqualification) sends
  `proof` (`state_letter`, `state_status`, `mvr`), `proof_state` (pre-filled
  with the state that acted) and, with an MVR, `mvr_checks` with all four boxes
  ticked. After a lifetime disqualification only `state_letter` is offered. The
  backend checks the state rules (the acting state; for an MVR, the licensing
  state) and its 422 speaks.
- **Notices** show `received_on_source` (a license action's date may be the
  date on the state's notice: "Notice dated"), `driver_statement`, `reheld_at`,
  and whatever `contents` holds (`contentRows`: "Serious violation", "Violated
  an out-of-service order" in our wording; `due_zone` and the source are
  hidden).
- **Files** (proof of reinstatement — required —, the state's letter, the signed
  paper notice, the disqualification notice) are uploaded with
  `useTicketFileUpload` from `entities/safety` (`POST /safety/ticket-files`,
  `ui/forms/ticket-file-field.tsx`) with the field's `purpose`
  (`reinstatement_proof`, `state_letter`, `signed_notice`,
  `disqualification_evidence`) and sent as uuids. Allowed with
  `citation:manage` or `cdl_disqualification:record` (`canAttach`); 25 MB cap;
  a finished upload is dropped when the form's driver changed. Save and close
  wait while an upload runs.
- **Errors**: the mutation toasts the backend's sentence
  (`showApiErrorToast`); a 409 / 422 is also put under the form's date / reason
  / proof field (`showRefusalUnder`).

## Cache & realtime

Every key is under `licenseHoldKeys.root` =
`safetyKeys.sub(scopeKey, "citations", "license_holds")`, inside the
registered `citations` Safety area, so `useSafetyRealtime` refetches it with
the area. Writes invalidate it plus the compliance board and the Safety
summary. `useLicenseHoldsRealtime` (mounted by `LicenseHoldsBoard`) also
refetches it on the `conviction_notice.*`, `license_action.*` and
`cdl_disqualification.*` kinds (confirm and clear both arrive as `decided`;
`hold_released` and `reheld` match by prefix).

## Layout

- `api/` keys · `hooks/` queries, writes, URL state · `model/` URL contract ·
  `lib/` labels, payload builders · `realtime/` the kind filter and hook
- `ui/license-holds-page.tsx` — `LicenseHoldsHeader` (title, "How this works",
  the Record menu) and `LicenseHoldsBoard` (summary cards, the list, both
  record dialogs)
- `ui/holds-table.tsx` — the list; `ui/list-cells.tsx` — its cells;
  `ui/list-toolbar.tsx` — its quick filters
- `ui/record-actions.tsx` — the steps and their forms, shared by the record
  dialogs' action bar and the list's Next
- `ui/notice-dialog.tsx`, `ui/disqualification-dialog.tsx` — `KanbanCardDialog`
  records; `ui/forms/*` — the `FormModal` forms and the upload field
- Zod schemas: `shared/schemas/license-hold-forms.schema.ts`,
  `shared/schemas/cdl-disqualification-forms.schema.ts`
