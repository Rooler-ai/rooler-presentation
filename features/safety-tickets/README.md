# Safety › Tickets (`features/safety-tickets`)

Handoff: [`docs/guides/safety/handoff/14-tickets-convictions-disqualifications.md`](../../../../docs/guides/safety/handoff/14-tickets-convictions-disqualifications.md) §1.

## Screens

- **`/safety/tickets`** — `TicketsBoard`: a `DataGridTable` fed by `GET /safety/citations`; the
  toolbar leads with the view dropdown — Open (`is_open`, the default) / Needs duplicate check
  (`needs_duplicate_check`) / All, `?view=` — then search, the `query-config` quick filters and
  the filter panel; headers sort on the server. The page header carries "Enter MVR"
  (`features/safety-mvr-entry`, → `/safety/tickets/mvr`) and "New ticket" (`NewTicketButton`,
  → `/safety/tickets/new`; the old `?new=1` deep link goes on to it). A row whose
  `review_reasons[]` isn't empty shows a "Needs review" badge.
- **`/safety/tickets/new`** — `widgets/create-ticket-page`, the create-page shell (Auto / Manual
  pills in the 848px card). Manual is `TicketCreateForm`: the whole form on one scrolling card;
  under several companies it asks for the company (`CompanyField` + `withCompanyUuid`). Auto is
  two steps: the driver and 1–6 photos / PDFs (`DocumentReadUploadStep` + `useDocumentReadStep`,
  `@/entities/safety`), Next reads them (`lib/read-ticket.ts` → `POST /safety/citations/extract`),
  then the same form opens filled (`ticketReadToDefaults`) under `TicketReadResult`. Save lands on
  the ticket's page. Edit ticket stays a modal (`EditTicketDialog`).
- **`/safety/tickets/{uuid}`** — `TicketDetailPage` on the Safety record frame: "Needs review"
  (one check per `review_reasons[]` entry, `model/ticket-review.ts`), the facts strip, Court and
  handling | Result, the driver's charges (`CompensationsSection source="citation"`), the Ticket
  info rail and the Files card (ticket photo, court proof — opened through the File Manager).

## Rules

- **Buttons come only from `actions[]`** (`model/citation-actions.ts`). Unknown keys are skipped;
  `charge_driver` needs `pay_decision:approve`, `open_court_track` also
  `dataqs:write`, every other key `citation:manage`.

  | key                       | where            | what                                                                                                                                                              |
  | ------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `record_result`           | header (primary) | `RecordResultDialog` → `POST …/result` (`reduced` needs `reduced_to_text`)                                                                                        |
  | `open_court_track`        | header           | link to `/safety/disputes?new=violation:{violation_uuid}&citation={uuid}`: New dispute on "Fight the ticket", then `PUT …/court {citation_uuid}` links the ticket |
  | `correct_conviction_call` | header           | `ConvictionCallDialog` → `POST …/conviction-call`                                                                                                                 |
  | `edit`                    | header           | `EditTicketDialog` → `PATCH` with only the changed fields                                                                                                         |
  | `delete`                  | header overflow  | confirm → `DELETE`                                                                                                                                                |
  | `not_a_duplicate`         | banner           | "Not the same ticket: count it" → `PATCH {not_a_duplicate: true}`; "It's the same ticket" → `DELETE` (only while `delete` is listed)                              |
  | `decide_seriousness`      | banner           | `DecideSeriousnessDialog` → `PATCH {seriousness, serious_kind}`                                                                                                   |
  | `answer_license_action`   | banner           | `AnswerLicenseActionDialog` → `PATCH {led_to_license_action}` (Yes / No)                                                                                          |
  | `confirm_on_mvr`          | banner           | `ConvictionCallDialog mode="confirm_on_mvr"` → `POST …/conviction-call {counts_as_conviction: false, reason}`                                                     |
  | `charge_driver`           | Main             | `CompensationsSection` (shared compensation contract)                                                                                                             |

- Nothing computes a status, due date or seriousness; the labels in `lib/citation-display.ts`
  only word the server's enums. 409s toast the backend's sentence (`showApiErrorToast`).
- Cache keys: own root `["safety-citations", scopeKey, …]` (`api/citation-keys.ts`).
  `useCitationsRealtime` (mounted by the Tickets route layout) refetches it on
  `safety.changed` with `area: "citations"` and a `citation.*` kind (or a bulk change).

- **Court time zone** (`lib/court-time.ts`): the court's clock is typed in the court's zone —
  the one picked, else the state's own (the backend's `STATE_TIMEZONES` minus the 13 two-zone
  states). `court_at` goes with that zone's offset on that date (DST-correct); list and page show
  it back in that zone with its abbreviation. A two-zone state nobody picked for leaves
  `court_timezone` null and the server asks in `review_reasons` (`court_timezone_needed`).
- **Traffic school** (384.226) is dropped from Handling when the driver's license kind
  (`useDriverLicenseKind`, `compliance:read`) says holder or unknown and the ticket isn't
  parking / weight / defect (`trafficSchoolRefused`). Without `compliance:read` it stays and the
  server's 422 explains.
- **The disqualifying offense** (`disq_kind`) is changed from the Result panel under `edit`
  (`DisqKindDialog` → `PATCH {disq_kind}`).
- **Files**: `TicketFileField` uploads on pick through `useTicketFileUpload` (`ticket_photo` on
  New / Edit ticket, `court_proof` on Record the result); Save waits for the upload.
- **Auto Create** (`/safety/tickets/new`, `citation:manage`): what the ticket shows fills the
  field, what it doesn't stays blank (`lib/ticket-draft.ts`); the first stored upload becomes the
  ticket photo; the court time is read on the court zone's clock (a two-zone state sends none:
  the person picks the zone and types it). The driver check, warnings and Rooler's seriousness
  call sit over the form (`TicketReadResult`); changing the driver drops the photo, the stored
  files and the check. Nothing is saved until the usual create; the stored files are kept only
  then (`ReadUploads.keep`).

## Not built yet

- `same_stop_as_uuid` is shown, not edited.
- The read carries only file uuids (no name), so the Files card says "Ticket photo" / "Court
  proof"; opening one needs `file:read` (File Manager link).
