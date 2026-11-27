"use client";

import { useState, type ReactNode } from "react";

import { AssigneeSelect } from "@/entities/member";
import type {
  AppHrHiringSchemasOrientationRecordSummary as RecordSummary,
  RecordReviewedKind,
  TopicRead,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { DateTimeField, ScopedLink, showApiErrorToast } from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconChevronRight, IconPlus, IconXClose } from "@/shared/ui/icons";

import { openScreeningReport } from "../../hooks/use-candidate-screening-mutations";
import { RECORD_KINDS, RECORD_LABELS, firstName, formatSlot } from "../../lib/orientation-result";

/** "Session ———" — the frame's 16px semibold title with a rule to the right. */
export const SectionTitle = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center gap-3">
    <h2 className="text-base/5 font-semibold whitespace-nowrap text-label">{children}</h2>
    <span aria-hidden className="h-px flex-1 bg-line" />
  </div>
);

export const FieldError = ({ message }: { message?: string }) =>
  message ? <p className="text-xs/4.5 font-medium text-accent-red">{message}</p> : null;

/** A radio row / chip of the frame: 2px primary border when picked. */
const choiceClass = (picked: boolean, disabled?: boolean) =>
  cn(
    "flex items-center gap-1.5 rounded-xl border bg-surface px-3 py-2 text-sm/5 font-medium",
    picked ? "border-primary text-primary ring-1 ring-primary" : "border-line text-label",
    disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
  );

/** Items of the frame's white list card, divided by hairlines. */
const ListCard = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
    {children}
  </div>
);

const RoundIconButton = ({
  label,
  onClick,
  href,
  disabled,
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
}) => {
  const className =
    "flex size-6 shrink-0 items-center justify-center rounded-full border border-line text-label-secondary hover:text-label disabled:opacity-50";
  const icon = <IconChevronRight className="size-4" aria-hidden="true" />;
  return href ? (
    <ScopedLink href={href} className={className} aria-label={label}>
      {icon}
    </ScopedLink>
  ) : (
    <button
      type="button"
      className={className}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      {icon}
    </button>
  );
};

// ── Session: the instructor ─────────────────────────────────────────────────

export interface InstructorOption {
  uuid: string;
  label: string;
}

/**
 * The instructor as radio chips (the frame's "Rachel Kim · Mike Torres ·
 * You"): the event's staff, the saved instructor and you, then "Someone else"
 * — the shared member picker (office staff) for anyone not listed.
 */
export const InstructorChips = ({
  options,
  value,
  onChange,
  disabled,
}: {
  options: InstructorOption[];
  value: string;
  onChange: (uuid: string) => void;
  disabled?: boolean;
}) => {
  const [picked, setPicked] = useState<InstructorOption | null>(null);
  const shown =
    picked && !options.some((o) => o.uuid === picked.uuid) ? [...options, picked] : options;

  return (
    <div className="flex flex-col gap-1.5">
      <RadioGroup
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        aria-label="Instructor"
        className="flex flex-wrap gap-1.5"
      >
        {shown.map((option) => (
          <label
            key={option.uuid}
            className={cn("min-w-[120px] flex-1", choiceClass(value === option.uuid, disabled))}
          >
            <RadioGroupItem value={option.uuid} />
            <span className="truncate">{option.label}</span>
          </label>
        ))}
      </RadioGroup>
      {disabled ? null : (
        <AssigneeSelect
          value={value || null}
          staffOnly
          allowNone={false}
          onChange={(uuid, label) => {
            if (!uuid) return;
            setPicked({ uuid, label: label ?? "Instructor" });
            onChange(uuid);
          }}
        >
          <button
            type="button"
            className="self-start rounded-sm text-sm/5 font-medium text-primary hover:underline"
          >
            Someone else…
          </button>
        </AssigneeSelect>
      )}
    </div>
  );
};

// ── Records reviewed with the driver ───────────────────────────────────────

const recordLine = (record: RecordSummary | undefined): string => {
  if (!record) return "Not on file yet";
  return [
    record.report_date ? formatDate(record.report_date) : null,
    record.status.replaceAll("_", " "),
  ]
    .filter(Boolean)
    .join(" · ");
};

/**
 * MVR / PSP (from the form's `records`) and Previous employer answers (the
 * backend lists no PEV record — its row opens the PEV tab): a checkbox, the
 * report line and a chevron that opens the report the way the screening body
 * does.
 */
export const RecordsList = ({
  records,
  value,
  onChange,
  pevHref,
  disabled,
}: {
  records: RecordSummary[];
  value: Record<RecordReviewedKind, boolean>;
  onChange: (kind: RecordReviewedKind, reviewed: boolean) => void;
  pevHref: string;
  disabled?: boolean;
}) => (
  <ListCard>
    {RECORD_KINDS.map((kind) => {
      const record = records.find((r) => r.kind === kind);
      const checkUuid = record?.check_uuid ?? null;
      const id = `record-${kind}`;
      return (
        <div key={kind} className="flex items-center justify-between gap-3 px-3 py-2.5">
          <div className="flex min-w-0 items-start gap-2">
            <Checkbox
              id={id}
              className="mt-0.5"
              checked={value[kind]}
              disabled={disabled}
              onCheckedChange={(next) => onChange(kind, next === true)}
            />
            <label htmlFor={id} className="flex min-w-0 cursor-pointer flex-col">
              <span
                className={cn("text-sm/5 font-medium", value[kind] ? "text-primary" : "text-label")}
              >
                {record?.label ?? RECORD_LABELS[kind]}
              </span>
              <span className="text-xs/4.5 font-medium text-label-secondary">
                {kind === "pev" ? "On the PEV tab" : recordLine(record)}
              </span>
            </label>
          </div>
          {kind === "pev" ? (
            <RoundIconButton label="Open the PEV tab" href={pevHref} />
          ) : checkUuid ? (
            <RoundIconButton
              label={`Open the ${RECORD_LABELS[kind]}`}
              onClick={() =>
                void openScreeningReport(checkUuid).catch((error: unknown) =>
                  showApiErrorToast(error, "Could not open the report."),
                )
              }
            />
          ) : null}
        </div>
      );
    })}
  </ListCard>
);

// ── Topics covered ──────────────────────────────────────────────────────────

export interface TopicValue {
  key: string;
  covered: boolean;
  note: string;
}

/**
 * One row per topic: checkbox, label (required ones starred), "+ Note".
 * Unavailable topics (hazmat without an H / X endorsement) are disabled with
 * the backend's reason; topics a partly completed session carried over say
 * so; `missing` marks the required ones the last save was refused for.
 */
export const TopicsList = ({
  topics,
  carriedOver,
  value,
  onChange,
  missing,
  disabled,
}: {
  topics: TopicRead[];
  carriedOver: string[];
  value: TopicValue[];
  onChange: (key: string, patch: Partial<TopicValue>) => void;
  missing: Set<string>;
  disabled?: boolean;
}) => {
  const [notesOpen, setNotesOpen] = useState<Set<string>>(() => new Set());
  const openNote = (key: string) => setNotesOpen((prev) => new Set(prev).add(key));

  return (
    <ListCard>
      {topics.map((topic) => {
        const entry = value.find((v) => v.key === topic.key);
        const available = topic.available !== false;
        const carried = carriedOver.includes(topic.key);
        const starred = available && (topic.required || carried);
        const noteShown = notesOpen.has(topic.key) || Boolean(entry?.note);
        const id = `topic-${topic.key}`;
        return (
          <div key={topic.key} className="flex flex-col gap-2 px-3 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2">
                <Checkbox
                  id={id}
                  className="mt-0.5"
                  checked={available && (entry?.covered ?? false)}
                  disabled={disabled || !available}
                  onCheckedChange={(next) => onChange(topic.key, { covered: next === true })}
                />
                <label
                  htmlFor={id}
                  className={cn("flex min-w-0 flex-col", available && "cursor-pointer")}
                >
                  <span
                    className={cn(
                      "text-sm/5 font-medium",
                      !available
                        ? "text-label-tertiary"
                        : missing.has(topic.key)
                          ? "text-accent-red"
                          : "text-label",
                    )}
                  >
                    {topic.label}
                    {starred ? <span className="text-accent-red">*</span> : null}
                  </span>
                  {!available && topic.unavailable_reason ? (
                    <span className="text-xs/4.5 font-medium text-label-tertiary">
                      {topic.unavailable_reason}
                    </span>
                  ) : carried ? (
                    <span className="text-xs/4.5 font-medium text-label-secondary">
                      Carried over from the last session
                    </span>
                  ) : null}
                </label>
              </div>
              {available && !noteShown && !disabled ? (
                <button
                  type="button"
                  onClick={() => openNote(topic.key)}
                  className="flex h-6 shrink-0 items-center gap-0.5 rounded-full border border-line px-1.5 text-xs/5 font-medium text-primary"
                >
                  <IconPlus className="size-3.5" aria-hidden="true" />
                  Note
                </button>
              ) : null}
            </div>
            {available && noteShown ? (
              <Textarea
                value={entry?.note ?? ""}
                onChange={(event) => onChange(topic.key, { note: event.target.value })}
                disabled={disabled}
                aria-label={`Note on ${topic.label}`}
                placeholder="What you went over"
                rows={2}
                maxLength={2000}
                className="min-h-16 resize-none rounded-xl border-line bg-surface text-sm shadow-none"
              />
            ) : null}
          </div>
        );
      })}
    </ListCard>
  );
};

// ── Pre-Load Follow-ups ─────────────────────────────────────────────────────

/**
 * Follow-ups become tasks assigned to the instructor, due in 5 days unless
 * the backend is told otherwise. The box's text is added on "Add, due in 5
 * days" — or on save, so nothing typed is lost.
 */
export const FollowUps = ({
  items,
  draft,
  onDraftChange,
  onAdd,
  onRemove,
  canAdd,
  disabled,
}: {
  items: { label: string; due_on: string | null }[];
  draft: string;
  onDraftChange: (text: string) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
  canAdd: boolean;
  disabled?: boolean;
}) => (
  <div className="flex flex-col gap-2 overflow-hidden rounded-xl border border-line bg-surface p-3">
    {items.length > 0 ? (
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-3 px-3 py-2">
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm/5 font-medium break-words text-label">{item.label}</span>
              <span className="text-xs/4.5 font-medium text-label-secondary">
                {item.due_on ? `Due ${formatDate(item.due_on)}` : "Due in 5 days"}
              </span>
            </div>
            {disabled ? null : (
              <button
                type="button"
                onClick={() => onRemove(index)}
                aria-label={`Remove ${item.label}`}
                className="shrink-0 text-label-tertiary hover:text-label"
              >
                <IconXClose className="size-4" aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
    ) : null}
    {disabled ? null : (
      <>
        <Textarea
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          aria-label="Follow-up"
          placeholder="Anything to do before the first load"
          maxLength={255}
          className="h-[88px] resize-none rounded-xl border-line bg-surface text-sm shadow-none placeholder:text-label-quaternary"
        />
        <button
          type="button"
          onClick={onAdd}
          disabled={!canAdd || !draft.trim()}
          className="flex h-10 items-center self-start rounded-xl border border-line bg-surface px-3 text-sm/5 font-medium text-primary disabled:opacity-50"
        >
          Add, due in 5 days
        </button>
      </>
    )}
  </div>
);

// ── Sign-off ────────────────────────────────────────────────────────────────

/**
 * The two ways the driver signs (frame "Sign-off"): sent through Documenso —
 * the step completes when they sign — or on this device, where they type
 * their legal name and tick the confirmation.
 */
export const SignOff = ({
  driverName,
  sendAvailable,
  sendReason,
  mode,
  onModeChange,
  typedName,
  onTypedNameChange,
  confirmed,
  onConfirmedChange,
  errors,
  disabled,
}: {
  driverName: string;
  sendAvailable: boolean;
  sendReason: string | null;
  mode: "" | "send" | "device";
  onModeChange: (mode: "send" | "device") => void;
  typedName: string;
  onTypedNameChange: (name: string) => void;
  confirmed: boolean;
  onConfirmedChange: (confirmed: boolean) => void;
  errors: { mode?: string; typedName?: string; confirmed?: string };
  disabled?: boolean;
}) => {
  const first = firstName(driverName);
  const cards = [
    {
      value: "send" as const,
      title: `Send to ${first} to sign`,
      line: sendAvailable
        ? "By text and email, through Documenso. The step completes when they sign."
        : (sendReason ?? "Sending for signature isn't available."),
      off: !sendAvailable,
    },
    {
      value: "device" as const,
      title: `${first} signs on this device`,
      line: "They type their name here while you're together.",
      off: false,
    },
  ];

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
      <RadioGroup
        value={mode}
        onValueChange={(next) => onModeChange(next as "send" | "device")}
        disabled={disabled}
        aria-label="How the driver signs"
        className="grid grid-cols-1 gap-1.5 p-3 sm:grid-cols-2"
      >
        {cards.map((card) => {
          const picked = mode === card.value;
          return (
            <label
              key={card.value}
              className={cn(
                "flex items-start gap-1.5 rounded-lg border p-3",
                picked ? "border-primary ring-1 ring-primary" : "border-line",
                card.off || disabled ? "cursor-not-allowed" : "cursor-pointer",
              )}
            >
              <span className="flex py-0.5">
                <RadioGroupItem value={card.value} disabled={card.off} />
              </span>
              <span className="flex min-w-0 flex-col">
                <span
                  className={cn(
                    "text-sm/4.5 font-semibold",
                    picked ? "text-primary" : card.off ? "text-label-tertiary" : "text-label",
                  )}
                >
                  {card.title}
                </span>
                <span className="text-xs/4.5 font-medium text-label-secondary">{card.line}</span>
              </span>
            </label>
          );
        })}
      </RadioGroup>
      {errors.mode ? (
        <div className="px-3 pb-3">
          <FieldError message={errors.mode} />
        </div>
      ) : null}
      {mode === "device" ? (
        <div className="flex flex-col gap-3 border-t border-line p-3">
          <div className="flex flex-col gap-1">
            <Input
              value={typedName}
              onChange={(event) => onTypedNameChange(event.target.value)}
              disabled={disabled}
              aria-label="Driver's typed name"
              placeholder={`${driverName} types their full name`}
              maxLength={255}
              className="h-11 rounded-xl border-line bg-surface text-sm shadow-none placeholder:text-label-quaternary"
            />
            <FieldError message={errors.typedName} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="flex cursor-pointer items-start gap-2 text-sm/5 font-medium text-label">
              <Checkbox
                className="mt-0.5"
                checked={confirmed}
                disabled={disabled}
                onCheckedChange={(next) => onConfirmedChange(next === true)}
              />
              I attended this orientation and went over the topics checked above.
            </label>
            <FieldError message={errors.confirmed} />
          </div>
        </div>
      ) : null}
    </div>
  );
};

// ── No-show / Partly completed: the next session ───────────────────────────

/** Partly completed: which required topics the next session has to cover. */
export const CarryOverNote = ({ labels }: { labels: string[] }) => (
  <div className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-3">
    {labels.length > 0 ? (
      <>
        <p className="text-sm/5 font-medium text-label">
          {labels.length === 1
            ? "This required topic carries over to the next session:"
            : "These required topics carry over to the next session:"}
        </p>
        <ul className="list-disc pl-5 text-sm/5 font-medium text-label-secondary">
          {labels.map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ul>
      </>
    ) : (
      <p className="text-sm/5 font-medium text-label-secondary">
        Every required topic is checked, so nothing carries over.
      </p>
    )}
  </div>
);

/**
 * The next suggested slots, "Choose a date and time" (the shared date + time
 * fields, shown when picked) and "Pick a date later", as the frame's radio rows.
 * The slots are labelled in `timeZone` (the event's — the company's) with its
 * short name.
 */
export const RescheduleChoices = ({
  slots,
  timeZone,
  laterValue,
  customValue,
  value,
  onChange,
  customLocal,
  onCustomChange,
  customError,
  note,
  disabled,
}: {
  slots: Date[];
  /** The event's `timezone`; the viewer's when missing. */
  timeZone?: string | null;
  laterValue: string;
  customValue: string;
  value: string;
  onChange: (value: string) => void;
  /** The custom `YYYY-MM-DDTHH:MM` (local). */
  customLocal: string;
  onCustomChange: (local: string) => void;
  customError?: string;
  note: string;
  disabled?: boolean;
}) => (
  <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3">
    <RadioGroup
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      aria-label="Next session date"
      className="flex flex-col gap-1.5"
    >
      {[
        ...slots.map((slot) => ({ value: slot.toISOString(), label: formatSlot(slot, timeZone) })),
        { value: customValue, label: "Choose a date and time" },
        { value: laterValue, label: "Pick a date later" },
      ].map((option) => (
        <label key={option.value} className={choiceClass(value === option.value, disabled)}>
          <RadioGroupItem value={option.value} />
          {option.label}
        </label>
      ))}
    </RadioGroup>
    {value === customValue ? (
      <div className="flex flex-col gap-1">
        <DateTimeField value={customLocal} onChange={onCustomChange} disabled={disabled} />
        <FieldError message={customError} />
      </div>
    ) : null}
    <p className="text-xs/4.5 font-medium text-label-secondary">{note}</p>
  </div>
);
