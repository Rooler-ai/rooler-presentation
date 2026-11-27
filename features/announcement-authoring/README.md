# announcement-authoring

Administration › General › Announcements (BAC-525, stage 2): an organization's admins write
**template** announcements for their own people. Web surface only for now. The reader that shows
them is `features/announcements`, and the card both use is `TemplateAnnouncementCard` from
`@/entities/announcement`.

## Routes and permissions

| Route                                          | What it shows                                      |
| ---------------------------------------------- | -------------------------------------------------- |
| `/{org}/company-settings/announcements`        | The list (`AnnouncementsPage`)                     |
| `/{org}/company-settings/announcements/new`    | A new draft (`AnnouncementEditorPage`)             |
| `/{org}/company-settings/announcements/{uuid}` | Edit one, or read it without `announcement:manage` |

- `announcement:read` covers the section: the guard `layout.tsx`, the rail item and the
  `COMPANY_SETTINGS_SECTION_PERMISSIONS` row. It lets a member see the list, the stats, the
  acknowledgements, the limits and the audience size.
- `announcement:manage` lets a member create, edit, publish, withdraw, archive and upload an
  image. Without it, the buttons are hidden and the form is read-only.
- Announcements belong to the organization, not to a company. The page doesn't use
  `RequireSingleCompany` and never reads `?company=`.

## Data

- `api/query-keys.ts` builds `["announcement-authoring", orgUuid, …]`. The keys are tied to the
  organization (not to the company scope key), and the prefix is listed in
  `ORGANIZATION_KEYED_PREFIXES`. It is deliberately not `["announcements"]`, which is the
  reader's cache.
- `hooks/use-announcement-authoring.ts` covers every `/announcements/manage/*` call and
  `GET /announcements/templates`. Two counts are read separately:
  - "N of max published" is its own `status=published` read, so the list's status filter
    doesn't change it;
  - each row's stats are read only once the announcement has been live (it is not a draft).
- Error handling:
  - create and update leave failures to the form. A 422 with `detail.field` (`template.title`,
    `audience.uuids`, …) or a FastAPI `loc` lands on its field (`model/api-errors.ts`), and
    anything else becomes a toast.
  - publish, withdraw and archive toast the backend's sentence. This covers the 409 when the
    publish limit is reached, and the 422 when `ends_at` is already past.
  - an image upload shows a 413 or 422 under the image field.

## The form (`model/announcement-form.ts`, pure, tested)

- The schema is built from the catalog. It checks the selected key's placements and each field's
  `required` / `max_length`.
- The catalog offers only the keys this build draws, in the placements both the catalog and the
  card allow (`model/template-catalog.ts`). An image template always requires `image_url`.
- The body sends only the fields the key lists. Text keeps its line breaks; only the ends are
  trimmed.
- The button's text and link must be set together. The link is an app path (`/…`, not `//…`) or
  `https://…`.
- Dates come from `DateTimeField` as local `YYYY-MM-DDTHH:MM` and go out as ISO with the
  browser's offset.
- `requires_acknowledgement` can't be combined with `repeat: "once"` or `max_impressions`. The
  backend refuses both with a 422, so the form blocks them too.
- PATCH builds the stored announcement and the form values through the same builder and sends
  only the top-level fields that differ. `template` and `audience` are sent whole.
- Audience kinds:

  | Kind        | Picker                                       |
  | ----------- | -------------------------------------------- |
  | Everyone    | none                                         |
  | Companies   | `EntitySelect entityType="company" multiple` |
  | Departments | `DepartmentMultiSelector`                    |
  | Roles       | `useCompanyRolesQuery` + `MultipleSelector`  |
  | People      | `EntitySelect entityType="user" multiple`    |

  The audience size is fetched after a debounce. People in the driver role never get these
  announcements, and the form says so.

## Not built yet

The driver-app target:

- `surface: "driver_app"`
- the `drivers_all` and `drivers` audiences
- `send_push`

`announcementFormToWrite` always sends `surface: "web"` and never sends `send_push`. Add the
target there and in `model/audience.ts`, which already summarises the driver kinds for the list.
A stored driver-app announcement opens to a notice instead of the form.
