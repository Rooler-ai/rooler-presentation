"use client";

import { useEffect, useId, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Controller, useForm, useWatch, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { WorkflowTemplateRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  EditEntityField,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  ScopedLink,
  useScopedRouter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconMinus, IconPlus } from "@/shared/ui/icons";
import { showInfoToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { useAddMatterMutation } from "../hooks/use-incident-file-mutations";
import { useIncidentFileQuery, useWorkflowTemplatesQuery } from "../hooks/use-incident-file-query";
import {
  addMatterIntro,
  decidedDirectionLine,
  insurerNoticeLine,
  isDriverDetail,
  matterStageFacts,
  physicalDamageChip,
  toMatterCreate,
  unprocessableDetail,
} from "../lib/add-matter";
import {
  directionTone,
  existingDisputeConflict,
  type ExistingDisputeConflict,
} from "../lib/incident-file-display";
import {
  customStage,
  dropStage,
  numberStages,
  reapplyWhen,
  stagesFromTemplate,
  templateHasStages,
  validateStages,
  type EditableStage,
} from "../lib/stage-editor";
import { MATTER_NOTE_MIN, addMatterSchema, type AddMatterValues } from "../model/schemas";
import { showMatterWarnings } from "./matter-warnings-toast";
import { FormError, MatterChip } from "./parts";

const FORM_ID = "add-matter-form";

/** A ticket or a charge starts on Disputes (the court date, the lawyer, the hold on paying it). */
const NEW_DISPUTE_HREF = "/safety/disputes?new=1";

const EMPTY_VALUES: AddMatterValues = {
  title: "",
  owner: "",
  direction: "recovery",
  damageTo: null,
  driverUuid: "",
  note: "",
};

/** Three tiles to a row at the modal's full width, fewer on a narrow screen. */
const TILE_GRID = "grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-1.5";

/** The stage rows' buttons on the card background: the 36px square + and the text toggles. */
const STAGE_BUTTON =
  "flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface-card outline-none hover:bg-surface-tertiary focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

/** The text toggles' width: "Not applicable" and "Use it" swap without moving the name field. */
const STAGE_TOGGLE = "w-32 px-3 text-sm font-medium text-label";

const DIRECTIONS = [
  { value: "recovery", label: "Another party caused it: recover from them" },
  { value: "own", label: "Nobody else to recover from" },
] as const satisfies readonly { value: AddMatterValues["direction"]; label: string }[];

/** What the "Edit the template" slot gets: the picked kind, and a callback after a save or a reset. */
export interface TemplateEditorSlotProps {
  template: WorkflowTemplateRead;
  onSaved?: (template: WorkflowTemplateRead) => void;
}
export type TemplateEditorSlot = ComponentType<TemplateEditorSlotProps>;

/**
 * "Add a matter" (Figma 6184:100187): an 880px modal — the kinds as tiles
 * (`GET /claims/workflow-templates?incident_file_uuid=`; one that can't be
 * picked greyed with its reason), then for the picked kind what Rooler adds,
 * its suggested stages to rename, strike or add to, the title and the owner —
 * and who pays (physical damage: asked only when the file's fault is shared or
 * undecided), the note (the preventability review) or the driver who was hurt
 * (driver injury). Warnings in the answer become toasts ("Correct the crash").
 * Add the matter creates the claim or the crash's dispute
 * (`POST /incident-files/{uuid}/matters`); a ticket goes to Disputes instead.
 * A press outside keeps it open; while a save runs it can't close.
 */
export function AddMatterDialog({
  fileUuid,
  open,
  onOpenChange,
  templateEditor,
  initialKind = null,
}: {
  fileUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Renders "Edit the template" (claim:update; it hides itself for ticket and preventability). */
  templateEditor?: TemplateEditorSlot;
  /**
   * The kind picked on open once the kinds load ("Add a recovery claim" →
   * `physical_damage`; the form's direction already says recovery). Ignored
   * when that kind isn't available.
   */
  initialKind?: string | null;
}) {
  const router = useScopedRouter();
  const addMatter = useAddMatterMutation(fileUuid);
  const pending = addMatter.isPending;
  const [kind, setKind] = useState<string | null>(null);
  // Each opening starts with no kind picked (the body under it mounts afresh).
  const [shownOpen, setShownOpen] = useState(open);
  if (open !== shownOpen) {
    setShownOpen(open);
    if (open) setKind(null);
  }
  const close = () => onOpenChange(false);

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Add a matter"
      size="xl"
      keepOnOutsidePress
      footer={
        kind === "ticket" ? (
          <FormModalFooter
            onCancel={close}
            onSubmit={() => router.push(NEW_DISPUTE_HREF)}
            submitLabel="Go to Disputes"
          />
        ) : (
          <FormModalFooter
            formId={FORM_ID}
            onCancel={close}
            isPending={pending}
            submitLabel="Add the matter"
            pendingLabel="Adding…"
            submitDisabled={kind === null}
          />
        )
      }
    >
      <ReportingBoundary name="incident-file-add-matter" variant="compact">
        <AddMatterBody
          fileUuid={fileUuid}
          kind={kind}
          onKind={setKind}
          addMatter={addMatter}
          onDone={close}
          templateEditor={templateEditor}
          initialKind={initialKind}
        />
      </ReportingBoundary>
    </FormModal>
  );
}

/** The modal's body; mounted only while it is open, so each opening starts afresh. */
function AddMatterBody({
  fileUuid,
  kind,
  onKind,
  addMatter,
  onDone,
  templateEditor: TemplateEditor,
  initialKind,
}: {
  fileUuid: string;
  kind: string | null;
  onKind: (kind: string) => void;
  addMatter: ReturnType<typeof useAddMatterMutation>;
  onDone: () => void;
  templateEditor?: TemplateEditorSlot;
  initialKind: string | null;
}) {
  const templatesQuery = useWorkflowTemplatesQuery(fileUuid, true);
  // The file's fault decision and driver (a cache hit on the file's own page;
  // the crash tab caches the file under the crash, so it is read once here).
  const file = useIncidentFileQuery({ fileUuid }).data;
  const faultDecision = file?.fault?.decision ?? null;
  const fileDriver = file?.driver ?? null;
  const [stages, setStages] = useState<EditableStage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<ExistingDisputeConflict | null>(null);
  const form = useForm<AddMatterValues>({
    resolver: zodResolver(addMatterSchema),
    defaultValues: EMPTY_VALUES,
  });
  const pending = addMatter.isPending;

  const templates = templatesQuery.data ?? [];

  // The preset applies once, when the kinds arrive; the body mounts afresh on
  // each opening. An effect, not a render-time update: the kind is the modal's
  // state, and a child may not set its parent's state while rendering.
  const presetDone = useRef(initialKind === null);
  const kinds = templatesQuery.data;
  useEffect(() => {
    if (presetDone.current || !kinds) return;
    presetDone.current = true;
    const preset = kinds.find((t) => t.kind === initialKind);
    if (preset && preset.available !== false) {
      onKind(preset.kind);
      // The direction effect below re-checks the conditions once the file's fault arrives.
      setStages(
        stagesFromTemplate(preset, matterStageFacts(preset, null, form.getValues("direction"))),
      );
    }
  }, [kinds, initialKind, onKind, form]);
  const template = templates.find((t) => t.kind === kind) ?? null;

  // Driver injury starts on the file's driver, also when the kind was preset
  // or picked before the file arrived.
  const fileDriverUuid = fileDriver?.uuid ?? null;
  // The file's label names only the file's driver: while another picked driver
  // resolves, the picker must not show that name for it.
  const pickedDriverUuid = useWatch({ control: form.control, name: "driverUuid" });
  // The picked physical damage tile's chip follows "Who pays for the damage".
  const direction = useWatch({ control: form.control, name: "direction" });
  const driverFallbackLabel =
    fileDriverUuid && pickedDriverUuid === fileDriverUuid ? (fileDriver?.label ?? null) : null;
  useEffect(() => {
    if (kind === "driver_injury" && fileDriverUuid && !form.getValues("driverUuid")) {
      form.setValue("driverUuid", fileDriverUuid);
    }
  }, [kind, fileDriverUuid, form]);

  // A stage whose `when` (handoff 45) doesn't hold for the matter's direction
  // starts not applicable; when the direction moves ("Who pays", or the file's
  // fault arriving), the conditions are checked again — a stage the user
  // toggled by hand stays as they left it.
  const templateKind = template?.kind ?? null;
  const templateDirection = template?.direction ?? null;
  useEffect(() => {
    if (!templateKind) return;
    const facts = matterStageFacts(
      { kind: templateKind, direction: templateDirection },
      faultDecision,
      direction,
    );
    setStages((prev) => reapplyWhen(prev, facts));
  }, [templateKind, templateDirection, faultDecision, direction]);

  const pick = (next: WorkflowTemplateRead) => {
    if (next.available === false) return;
    const nextDirection = next.direction === "own" ? "own" : "recovery";
    onKind(next.kind);
    setStages(stagesFromTemplate(next, matterStageFacts(next, faultDecision, nextDirection)));
    setError(null);
    setConflict(null);
    // The title and owner typed so far stay; the kind's own fields start over.
    form.reset({
      ...form.getValues(),
      direction: nextDirection,
      damageTo: null,
      driverUuid: fileDriver?.uuid ?? "",
      note: "",
    });
  };

  /** A saved or reset template re-seeds the stages when it is the kind picked (the list refetches too). */
  const onTemplateSaved = (saved: WorkflowTemplateRead) => {
    if (saved.kind === kind) {
      setStages(stagesFromTemplate(saved, matterStageFacts(saved, faultDecision, direction)));
    }
  };

  const onSubmit = form.handleSubmit((values) => {
    setConflict(null);
    if (!template) {
      setError("Choose what kind of matter it is.");
      return;
    }
    const stageError = templateHasStages(template) ? validateStages(stages) : null;
    setError(stageError);
    if (stageError) return;
    // Left out, the backend takes the file's driver; with none, someone must be picked.
    if (template.kind === "driver_injury" && file && !fileDriver && !values.driverUuid) {
      form.setError("driverUuid", { message: "Choose the driver who was hurt." });
      return;
    }

    addMatter.mutate(toMatterCreate(values, template, stages, faultDecision), {
      onSuccess: (created) => {
        const name = created.number ?? created.title ?? "the matter";
        showSuccessToast(
          created.first_stage
            ? `Added ${name}. It starts at ${created.first_stage}.`
            : `Added ${name}.`,
        );
        const notice = insurerNoticeLine(created.insurer_notice);
        const hold = created.legal_hold ? "The legal hold is on for this file." : null;
        if (notice || hold) {
          showInfoToast(notice ?? hold ?? "", notice && hold ? hold : undefined);
        }
        showMatterWarnings(created.warnings, file?.crash?.uuid ?? null);
        onDone();
      },
      // The modal shows the backend's sentence inline (design §5); the axios
      // interceptor has already reported the failure.
      onError: (caught) => {
        const existing = existingDisputeConflict(caught);
        setConflict(existing);
        // A 422's plain sentence is the real reason (the preventability
        // review's, handoff 32 §10); the driver's goes on the driver field.
        const reason = unprocessableDetail(caught);
        if (reason && template.kind === "driver_injury" && isDriverDetail(reason)) {
          form.setError("driverUuid", { message: reason });
          setError(null);
          return;
        }
        setError(existing?.message || reason || getErrorMessage(caught));
      },
    });
  });

  return (
    <Form {...form}>
      <form
        id={FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex flex-col gap-3"
      >
        <p className="text-sm/5 font-medium text-label-secondary">{addMatterIntro(file?.kind)}</p>

        {templatesQuery.isPending ? (
          <div aria-busy className={TILE_GRID}>
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-25 rounded-2xl" />
            ))}
          </div>
        ) : templatesQuery.isError ? (
          <FormError>{getErrorMessage(templatesQuery.error)}</FormError>
        ) : (
          <RadioGroup
            value={kind ?? ""}
            onValueChange={(next) => {
              const picked = templates.find((t) => t.kind === next);
              if (picked) pick(picked);
            }}
            aria-label="Kind of matter"
            className={TILE_GRID}
          >
            {templates.map((t) => (
              <KindTile
                key={t.kind}
                template={t}
                picked={t.kind === kind}
                chip={
                  t.kind === "physical_damage" && t.kind === kind && file
                    ? physicalDamageChip(faultDecision, direction)
                    : t.chip
                }
              />
            ))}
          </RadioGroup>
        )}

        {template?.kind === "ticket" ? (
          <p className="rounded-2xl border border-line bg-surface-card p-3 text-sm/5 font-medium text-label-secondary">
            Tickets and charges are handled on Disputes, so the court date, the lawyer and the hold
            on paying the ticket stay in one place. Paying a ticket usually counts as a conviction.
          </p>
        ) : template ? (
          <div className="flex flex-col overflow-hidden rounded-2xl border border-line">
            <WhatRoolerAdds lines={template.adds ?? []} />
            <div className="bg-surface p-3">
              <div className="flex flex-col gap-3">
                {templateHasStages(template) ? (
                  <>
                    <StagesEditor
                      stages={stages}
                      onChange={setStages}
                      disabled={pending}
                      action={
                        TemplateEditor ? (
                          <TemplateEditor template={template} onSaved={onTemplateSaved} />
                        ) : null
                      }
                    />
                    <hr className="border-line" />
                  </>
                ) : null}
                <div className="grid grid-cols-2 gap-1.5">
                  <EditTextField
                    control={form.control}
                    name="title"
                    label="Title"
                    placeholder="Rooler’s default title"
                    disabled={pending}
                  />
                  <EditEntityField
                    control={form.control}
                    name="owner"
                    label="Owner"
                    entityType="user"
                    disabled={pending}
                  />
                </div>
                {template.kind === "physical_damage" && file ? (
                  decidedDirectionLine(faultDecision) ? (
                    <DecidedDirection line={decidedDirectionLine(faultDecision) ?? ""} />
                  ) : (
                    <DirectionField control={form.control} disabled={pending} />
                  )
                ) : null}
                {template.kind === "physical_damage" ? (
                  <DamageToField control={form.control} disabled={pending} />
                ) : null}
                {template.kind === "driver_injury" && file ? (
                  <div className="grid grid-cols-2 gap-1.5">
                    <EditEntityField
                      control={form.control}
                      name="driverUuid"
                      label="Driver who was hurt"
                      entityType="driver"
                      selectedLabel={driverFallbackLabel}
                      required={!fileDriver}
                      disabled={pending}
                    />
                  </div>
                ) : null}
                {template.kind === "preventability" ? (
                  <EditTextareaField
                    control={form.control}
                    name="note"
                    label="What happened"
                    placeholder={`At least ${MATTER_NOTE_MIN} characters. Left empty, Rooler writes it.`}
                    disabled={pending}
                  />
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <FormError>
          {error}
          {conflict ? (
            <>
              {" "}
              <ScopedLink
                href={`/safety/disputes/${conflict.disputeUuid}`}
                className="font-medium text-primary hover:underline"
              >
                {conflict.number ? `Open ${conflict.number}` : "Open the dispute"}
              </ScopedLink>
            </>
          ) : null}
        </FormError>
      </form>
    </Form>
  );
}

/**
 * One kind (6184:100190): the title with the direction chip on the right and
 * the line; the picked one in a primary border and title; one that can't be
 * picked greyed with its reason in red. A label over a hidden radio.
 */
function KindTile({
  template,
  picked,
  chip,
}: {
  template: WorkflowTemplateRead;
  picked: boolean;
  /** The direction chip: the template's, or the picked physical damage's answer. */
  chip?: string | null;
}) {
  const id = useId();
  const unavailable = template.available === false;
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex min-h-25 min-w-0 flex-col gap-1 rounded-2xl p-3 font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring",
        picked
          ? "border-2 border-primary-disabled bg-surface-card p-[11px]"
          : "border border-line bg-surface",
        unavailable
          ? "cursor-not-allowed opacity-50"
          : "cursor-pointer hover:border-primary-disabled",
      )}
    >
      <RadioGroupItem id={id} value={template.kind} disabled={unavailable} className="sr-only" />
      <span className="flex min-w-0 items-start justify-between gap-2">
        <span
          className={cn(
            "min-w-0 pt-0.5 text-sm/5 font-semibold",
            picked ? "text-primary" : "text-label",
          )}
        >
          {template.label}
        </span>
        {chip ? <MatterChip label={chip} tone={directionTone(chip)} /> : null}
      </span>
      {template.description ? (
        <span className="text-xs/4 text-label-secondary">{template.description}</span>
      ) : null}
      {unavailable && template.unavailable_reason ? (
        <span className="mt-auto text-xs/4 text-accent-red">{template.unavailable_reason}</span>
      ) : null}
    </label>
  );
}

/** "What Rooler adds" (6184:100250): the grey band over the picked kind's fields. */
function WhatRoolerAdds({ lines }: { lines: readonly string[] }) {
  const id = useId();
  if (lines.length === 0) return null;
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-1 border-b border-line bg-surface-card p-3"
    >
      <h3 id={id} className="text-sm/5 font-semibold text-label">
        What Rooler adds
      </h3>
      <ul className="flex list-disc flex-col gap-0.5 ps-5 text-sm/5 font-medium text-label-secondary">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Stages (6198:101257: the box's full width, the heading 4px over the rows):
 * a row per stage — its number, the name to rename, "Not applicable" to strike
 * it (struck through and greyed, "—" for its number, still in the list) and
 * "Use it" to bring it back; a stage the user added has "Remove" instead —
 * then the fixed "Closed" row, a new stage's name with +, and the note on
 * struck stages.
 */
function StagesEditor({
  stages,
  onChange,
  disabled,
  action,
}: {
  stages: EditableStage[];
  onChange: (stages: EditableStage[]) => void;
  disabled: boolean;
  /** "Edit the template", right of the heading. */
  action?: ReactNode;
}) {
  const [draft, setDraft] = useState("");
  const draftInput = useRef<HTMLInputElement>(null);
  const { numbers, closedNumber } = numberStages(stages);

  const rename = (id: string, name: string) =>
    onChange(stages.map((stage) => (stage.id === id ? { ...stage, name } : stage)));
  /** + with no name yet asks for one: the cursor goes to the field. */
  const add = () => {
    const name = draft.trim();
    if (!name) {
      draftInput.current?.focus();
      return;
    }
    onChange([...stages, customStage(name)]);
    setDraft("");
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex min-h-5 items-center justify-between gap-2">
        <h3 className="text-sm/5 font-semibold text-label">Stages</h3>
        {action}
      </div>
      <div className="flex flex-col gap-1.5">
        <ol className="flex flex-col gap-1.5">
          {stages.map((stage, index) => {
            const number = numbers[index];
            const name = stage.name.trim() || `stage ${index + 1}`;
            return (
              <li key={stage.id} className="flex items-center gap-1">
                <div className="flex h-9 min-w-0 flex-1 overflow-hidden rounded-xl border border-line bg-surface focus-within:ring-2 focus-within:ring-ring">
                  <span className="flex w-9 shrink-0 items-center justify-center border-e border-line text-sm font-semibold text-label">
                    {number ?? <IconMinus className="size-5" aria-label="Not applicable" />}
                  </span>
                  <Input
                    value={stage.name}
                    aria-label={number ? `Stage ${number} name` : "Stage name, not applicable"}
                    disabled={disabled}
                    onChange={(event) => rename(stage.id, event.target.value)}
                    className={cn(
                      "h-full rounded-none border-0 bg-transparent px-3 font-medium text-label shadow-none focus-visible:ring-0",
                      stage.notApplicable && "text-label-tertiary line-through",
                    )}
                  />
                </div>
                {stage.stageKey === null ? (
                  <button
                    type="button"
                    className={cn(STAGE_BUTTON, STAGE_TOGGLE)}
                    disabled={disabled}
                    aria-label={`Remove ${name}`}
                    onClick={() => onChange(dropStage(stages, stage.id))}
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    className={cn(STAGE_BUTTON, STAGE_TOGGLE)}
                    disabled={disabled}
                    aria-pressed={stage.notApplicable}
                    aria-label={
                      stage.notApplicable ? `Use ${name} again` : `Mark ${name} not applicable`
                    }
                    onClick={() => onChange(dropStage(stages, stage.id))}
                  >
                    {stage.notApplicable ? "Use it" : "Not applicable"}
                  </button>
                )}
              </li>
            );
          })}
          <li className="flex h-9 items-center overflow-hidden rounded-xl border border-line bg-surface-card">
            <span className="flex w-9 shrink-0 items-center justify-center self-stretch border-e border-line text-sm font-semibold text-label-secondary">
              {closedNumber}
            </span>
            <span className="flex-1 px-3 text-sm font-medium text-label-secondary">Closed</span>
            <span className="px-3 text-xs text-label-tertiary">Always last</span>
          </li>
        </ol>
        <div className="flex items-center gap-1">
          <Input
            ref={draftInput}
            value={draft}
            aria-label="New stage"
            placeholder="New…"
            disabled={disabled}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add();
              }
            }}
            className="h-9 flex-1 rounded-xl border-line bg-surface px-3 font-medium text-label shadow-none placeholder:text-label-tertiary"
          />
          <button
            type="button"
            className={cn(STAGE_BUTTON, "w-9")}
            disabled={disabled}
            aria-label="Add the stage"
            onClick={add}
          >
            <IconPlus className="size-5 text-primary" aria-hidden />
          </button>
        </div>
      </div>
      <p className="text-xs/4 text-label-secondary">
        A stage marked not applicable stays in the history, crossed out. Stages can also be skipped
        later, with a reason, from the claim.
      </p>
    </div>
  );
}

const DAMAGE_TO_OPTIONS = [
  { value: "truck", label: "Truck" },
  { value: "trailer", label: "Trailer" },
] as const satisfies readonly { value: NonNullable<AddMatterValues["damageTo"]>; label: string }[];

/**
 * Physical damage (handoff 12 §3 driver's share, §7 "Add a matter"): the
 * truck or the trailer — picks the deductible the driver's share reads.
 * Two tiles in the kind picker's own style (`KindTile`), smaller; left
 * unset, the share asks for it later.
 */
function DamageToField({
  control,
  disabled,
}: {
  control: Control<AddMatterValues>;
  disabled: boolean;
}) {
  const id = useId();
  return (
    <Controller
      control={control}
      name="damageTo"
      render={({ field }) => (
        <fieldset disabled={disabled} className="flex flex-col gap-1.5">
          <legend className="mb-1 text-sm/5 font-medium text-label">
            Which one was damaged? (optional)
          </legend>
          <RadioGroup
            value={field.value ?? ""}
            onValueChange={(next) => field.onChange(next || null)}
            aria-label="Which one was damaged"
            className="grid grid-cols-2 gap-1.5"
          >
            {DAMAGE_TO_OPTIONS.map((option) => {
              const picked = field.value === option.value;
              return (
                <label
                  key={option.value}
                  htmlFor={`${id}-${option.value}`}
                  className={cn(
                    "flex min-h-10 cursor-pointer items-center justify-center rounded-xl p-2 text-sm/5 font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring",
                    picked
                      ? "border-2 border-primary-disabled bg-surface-card text-primary"
                      : "border border-line bg-surface text-label hover:border-primary-disabled",
                  )}
                >
                  <RadioGroupItem
                    id={`${id}-${option.value}`}
                    value={option.value}
                    className="sr-only"
                  />
                  {option.label}
                </label>
              );
            })}
          </RadioGroup>
        </fieldset>
      )}
    />
  );
}

/**
 * Physical damage when the file's fault decides who pays (handoff 32 §3): the
 * result, read only, in the choice's place; no direction is sent.
 */
function DecidedDirection({ line }: { line: string }) {
  return (
    <div className="flex flex-col">
      <p className="mb-2 text-sm/5 font-medium text-label">Who pays for the damage</p>
      <p className="flex min-h-9 items-center rounded-lg border border-line bg-surface-card px-3 py-2 text-sm/5 font-medium text-label-secondary">
        {line}
      </p>
    </div>
  );
}

/**
 * Physical damage when the fault is shared or undecided: who pays — recover it
 * from another party, or nobody else to recover from.
 */
function DirectionField({
  control,
  disabled,
}: {
  control: Control<AddMatterValues>;
  disabled: boolean;
}) {
  const id = useId();
  return (
    <Controller
      control={control}
      name="direction"
      render={({ field }) => (
        <fieldset disabled={disabled}>
          <legend className="mb-2 text-sm/5 font-medium text-label">Who pays for the damage</legend>
          <RadioGroup
            value={field.value}
            onValueChange={field.onChange}
            aria-label="Who pays for the damage"
            className="flex flex-col gap-1.5"
          >
            {DIRECTIONS.map((option) => (
              <label
                key={option.value}
                htmlFor={`${id}-${option.value}`}
                className={cn(
                  "flex min-h-9 cursor-pointer items-center rounded-lg border bg-surface px-3 py-2 text-sm/5 font-medium has-focus-visible:ring-2 has-focus-visible:ring-ring",
                  field.value === option.value
                    ? "border-primary text-primary"
                    : "border-line text-label",
                )}
              >
                <RadioGroupItem
                  id={`${id}-${option.value}`}
                  value={option.value}
                  className="sr-only"
                />
                {option.label}
              </label>
            ))}
          </RadioGroup>
        </fieldset>
      )}
    />
  );
}
