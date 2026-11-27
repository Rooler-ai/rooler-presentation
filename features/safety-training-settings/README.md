# Administration › Safety › Training (`features/safety-training-settings`)

Handoff: [`docs/guides/safety/handoff/15-training-lessons-and-rules.md`](../../../../docs/guides/safety/handoff/15-training-lessons-and-rules.md) "Settings".
Per company (`RequireSingleCompany`); reads need `training:manage` or `safety_event:read`, every
write `training:manage` (`useTrainingSettingsAccess`; read-only otherwise).

## Screens

- **`/company-settings/training`** (`TrainingSettingsPage`, Lessons / Rules pills, `?tab=`):
  - **Lessons** (`LessonsSection`): the catalog from `GET /settings/safety/training-lessons`
    (the first call fills in the starter catalog). Over the table, the two counts that say how far
    training is set up — lessons with material, rules on — and the next step
    (`catalogProgress`). Columns: Lesson, Topics (`topicLabel`: initialisms in capitals),
    Languages, Rules (a link to the Rules tab filtered to the lesson), Status
    (`LessonReadinessBadge` ← `lessonReadiness`: Turned off · Needs material · Ready · Assigning).
    A row opens the lesson's page; "Add lesson" (`AddLessonDialog`, title / pass mark / minutes →
    `POST`) goes there too.
  - **Rules** (`RulesEditor`): `GET/PUT /settings/safety/training-rules`, the whole ordered list
    saved at once (`SettingsSaveBar`). Each rule is a row that reads as the rule does
    (`ruleTriggerLabel` · `ruleMatchSummary` → lesson; delivery · due days · coach) with its on
    switch, and opens to its fields (`RuleCard`). An inspection rule shows only the conditions in
    use; the rest come from "Add a condition" (`RuleMatchEditor`). The API's `problem` shows on
    the row with "Open the lesson". `?lesson=<uuid>` narrows the list to one lesson's rules.
- **`/company-settings/training/lessons/{uuid}`** (`TrainingLessonPage`, `GET` +
  `PATCH /settings/safety/training-lessons/{uuid}`): the material drivers get in the main column —
  one language version at a time (`LessonMaterialCard` tabs + "Add a language",
  `LessonVariantEditor`: files by drag-and-drop → `POST …/files`, links, the quiz as No quiz /
  Quiz in the app / Outside link, `QuizEditor`); in the rail the lesson's settings
  (`LessonSettingsRail`, the settings-page rows), the **Driver's view** (`LessonDriverPreview`:
  the lesson as the app lays it out, live from the form, for the version on screen) and its rules
  (`LessonRulesCard`). Save sends only what changed (`formValuesToLessonUpdate`); `variants`
  goes whole when any version changed, since the backend replaces them all. A failed save switches
  to the version with the problem. `beforeunload` guards unsaved changes.

## Rules

- Nothing here computes a status or a hold: `readiness` is only a word for the read's
  `active` / `has_material` / `active_rules`; a rule's `problem` is the API's sentence.
- Cache keys under the Safety root (`trainingSettingsKeys`): a lesson write refetches the catalog,
  the rules (their `problem` / lesson chips) and the Coaching page's lesson picker.
- Limits mirror the backend (`shared/schemas/training-settings-form.schema.ts`): 50 MB a file,
  2–8 answers, 50 questions, `xx` / `xx-YY` language codes.
