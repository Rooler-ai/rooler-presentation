"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { cn } from "@/shared/lib/cn";
import { ConfirmDialog } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconEdit02, IconPlus, IconTrash01 } from "@/shared/ui/icons";

import { PARTY_ROLE_HINTS, partyInitials } from "../model/party-roles";
import { stakeholderPartySchema, type StakeholderFormValues } from "../model/stakeholder-form";
import { SAFETY_TONE_CLASSES, type SafetyTone } from "../model/tone";

/**
 * The Stakeholders card both the claim page and the incident file render: the
 * person rows (toned avatar, role line, secondary sub line), the inline
 * add / edit form with the role hints, and the confirm-then-remove flow. The
 * slices stay thin adapters: they map their read models onto `StakeholderRow`s,
 * keep their own mutation hooks and hand `onSave` / `onRemove` + pending flags
 * in, pass their permission flag, and keep their exact frame via `renderCard`.
 */

/** Radix Select can't hold "": these stand for "the whole file" and "nobody". */
const WHOLE_FILE = "__file";
const NOBODY = "__none";

/** Inset input look (min-h 44, radius 8). */
const inputClass = "min-h-11 rounded-lg border-line bg-surface-secondary text-sm";

/** Prefills the edit form; a row without it (and a uuid) gets no actions. */
export interface StakeholderDefaults {
  role: string;
  name: string;
  organization: string;
  phoneOrEmail: string;
  reference: string;
  /** null = acts for nobody in this file. */
  representsPartyUuid: string | null;
  /** null = on the whole file. */
  claimUuid: string | null;
}

/** What the form hands `onSave`: trimmed, "" → null, select sentinels resolved. */
export interface StakeholderSave {
  role: string;
  name: string | null;
  organization: string | null;
  phoneOrEmail: string | null;
  reference: string | null;
  representsPartyUuid: string | null;
  /** null = the whole file; only sent on create by the file slice. */
  claimUuid: string | null;
}

export interface StakeholderRow {
  /** The party uuid; derived people (the file's driver, its owner…) have none. */
  uuid?: string;
  /** A stable React key for a row without a uuid (e.g. "derived-driver"). */
  key?: string;
  /** Who: the name, else the organization, else a dash / role label — the slice decides. */
  name: string;
  /** The name drawn as a link instead of plain text (a derived driver's page). */
  nameLink?: ReactNode;
  /** The toned role line ("Adjuster", "Claim owner", "Filed with the insurer"). */
  roleLabel: string;
  tone: SafetyTone;
  /** The secondary line under the role (organization · phone · reference). */
  sub?: string | null;
  /** The dashed "nobody yet" slot (the claim page's "No adjuster"). */
  empty?: boolean;
  /** An error pinned under the row (the file page's legal-hold refusal). */
  alert?: string | null;
  /** A caution under the remove confirm's name (the file's attorney note). */
  removeNote?: string | null;
  /** Set = Remove is inert and says why (the legal hold), instead of failing after the confirm. */
  removeBlockedReason?: string | null;
  defaults?: StakeholderDefaults;
}

export interface StakeholdersCardProps {
  /** The eyebrow — "Stakeholders", or the file page's counted "Stakeholders · 4". */
  title: string;
  /** Wraps the label in a span with this id, for the frame's `aria-labelledby`. */
  titleId?: string;
  /** The slice's exact card frame (the claim page's ClaimCard, the file's section). */
  renderCard: (children: ReactNode) => ReactNode;
  rows: StakeholderRow[];
  /** claim:update — add, correct and remove. */
  canUpdate: boolean;
  /** The "Add a person" role select, in the slice's order. */
  roleOptions: readonly { value: string; label: string }[];
  /** The file's Reference field ("Claim or case number"); the claim form goes without. */
  withReference?: boolean;
  /**
   * "Acts for" choices — the file's parties as `{value: uuid, label}`. The form
   * drops the edited person from them and leaves the select out when none remain.
   */
  actsForOptions?: readonly { value: string; label: string }[];
  /** "For" choices — a claim matter or the whole file (the file page, create only). */
  forOptions?: readonly { value: string; label: string }[];
  /** Save: mutate, toast, then either `form.close()` or `form.fail(message)` inline. */
  onSave: (
    values: StakeholderSave,
    partyUuid: string | null,
    form: { close: () => void; fail: (message: string) => void },
  ) => void | Promise<void>;
  savePending: boolean;
  /** Remove a confirmed person: mutate, report, then `dialog.close()`. */
  onRemove: (partyUuid: string, dialog: { close: () => void }) => void | Promise<void>;
  removePending: boolean;
}

/** The people rows, the inline add / edit form, and the confirmed remove. */
export function StakeholdersCard({
  title,
  titleId,
  renderCard,
  rows,
  canUpdate,
  roleOptions,
  withReference = false,
  actsForOptions,
  forOptions,
  onSave,
  savePending,
  onRemove,
  removePending,
}: StakeholdersCardProps) {
  // null closed, "new" adding, else the party uuid being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<StakeholderRow | null>(null);

  const partyForm = (partyUuid: string | null, defaults?: StakeholderDefaults) => (
    <PartyForm
      partyUuid={partyUuid}
      defaults={defaults}
      roleOptions={roleOptions}
      withReference={withReference}
      actsForOptions={actsForOptions}
      forOptions={forOptions}
      pending={savePending}
      onSave={onSave}
      onDone={() => setEditing(null)}
    />
  );

  return renderCard(
    <>
      {/* The rail card's title row and rule (DetailSideCard's). */}
      <h2 id={titleId} className="text-lg/6 font-semibold text-label">
        {title}
      </h2>
      <div className="mt-3 h-px w-full bg-line" />
      <ul>
        {rows.map((row, index) => {
          const partyUuid = row.uuid;
          if (partyUuid && editing === partyUuid) {
            return (
              <li key={row.key ?? partyUuid} className="border-b border-line py-2.5">
                {partyForm(partyUuid, row.defaults)}
              </li>
            );
          }
          return (
            <PersonRow
              key={row.key ?? partyUuid ?? `slot-${index}`}
              row={row}
              actions={
                canUpdate && partyUuid && row.defaults ? (
                  <div className="flex shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit ${row.name}`}
                      title="Edit"
                      className="text-label-secondary"
                      onClick={() => setEditing(partyUuid)}
                    >
                      <IconEdit02 />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${row.name}`}
                      aria-disabled={row.removeBlockedReason ? true : undefined}
                      title={row.removeBlockedReason ?? `Remove ${row.name}`}
                      className={cn(
                        "text-label-secondary",
                        row.removeBlockedReason
                          ? "cursor-not-allowed text-label-quaternary hover:bg-transparent"
                          : "hover:text-accent-red",
                      )}
                      onClick={() => {
                        if (!row.removeBlockedReason) setRemoving(row);
                      }}
                    >
                      <IconTrash01 />
                    </Button>
                  </div>
                ) : null
              }
            />
          );
        })}
      </ul>
      {canUpdate ? (
        editing === "new" ? (
          <div className="border-t border-line pt-2.5">{partyForm(null)}</div>
        ) : (
          <Button
            type="button"
            variant="link"
            className="h-auto min-h-11 gap-1.5 self-start p-0 text-sm"
            onClick={() => setEditing("new")}
          >
            <IconPlus className="size-4" aria-hidden />
            Add a person
          </Button>
        )
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Remove this person?"
        description={
          removing
            ? [removing.name, removing.removeNote].filter(Boolean).join(" — ") || undefined
            : undefined
        }
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={removePending}
        onConfirm={() => {
          if (removing?.uuid) void onRemove(removing.uuid, { close: () => setRemoving(null) });
        }}
      />
    </>,
  );
}

function Avatar({
  name,
  tone,
  empty = false,
}: {
  name: string;
  tone: SafetyTone;
  empty?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold",
        empty ? "border border-dashed border-label-quaternary" : SAFETY_TONE_CLASSES[tone].pill,
      )}
    >
      {empty ? null : partyInitials(name)}
    </span>
  );
}

function PersonRow({ row, actions }: { row: StakeholderRow; actions?: ReactNode }) {
  const { tone } = row;
  return (
    <li className="flex flex-col gap-1.5 border-b border-line py-2.5">
      <div className="flex items-start gap-3">
        <Avatar name={row.name} tone={tone} empty={row.empty} />
        <div className="flex min-w-0 flex-1 flex-col">
          {row.nameLink && !row.empty ? (
            <span className="min-w-0 font-medium">{row.nameLink}</span>
          ) : (
            <span className={cn("font-medium", row.empty ? "text-label-secondary" : "text-label")}>
              {row.name}
            </span>
          )}
          <span
            className={cn(
              "text-[13px]",
              tone === "neutral" ? "text-label-secondary" : SAFETY_TONE_CLASSES[tone].text,
            )}
          >
            {row.roleLabel}
          </span>
          {row.sub ? (
            <span className="text-[13px] [overflow-wrap:anywhere] text-label-secondary">
              {row.sub}
            </span>
          ) : null}
        </div>
        {actions}
      </div>
      {row.alert ? (
        <p
          role="alert"
          className="rounded-lg border border-accent-orange/40 bg-accent-orange/10 px-3 py-2 text-[13px] text-accent-orange"
        >
          {row.alert}
        </p>
      ) : null}
    </li>
  );
}

function PartyForm({
  partyUuid,
  defaults,
  roleOptions,
  withReference,
  actsForOptions,
  forOptions,
  pending,
  onSave,
  onDone,
}: {
  /** null = a new person. */
  partyUuid: string | null;
  defaults?: StakeholderDefaults;
  roleOptions: StakeholdersCardProps["roleOptions"];
  withReference: boolean;
  actsForOptions: StakeholdersCardProps["actsForOptions"];
  forOptions: StakeholdersCardProps["forOptions"];
  pending: boolean;
  onSave: StakeholdersCardProps["onSave"];
  onDone: () => void;
}) {
  const form = useForm<StakeholderFormValues>({
    resolver: zodResolver(stakeholderPartySchema),
    defaultValues: {
      role: defaults?.role ?? "",
      name: defaults?.name ?? "",
      organization: defaults?.organization ?? "",
      phoneOrEmail: defaults?.phoneOrEmail ?? "",
      reference: defaults?.reference ?? "",
      representsPartyUuid: defaults?.representsPartyUuid ?? NOBODY,
      claimUuid: defaults?.claimUuid ?? WHOLE_FILE,
    },
    mode: "onSubmit",
    reValidateMode: "onSubmit",
  });
  const [serverError, setServerError] = useState<string | null>(null);

  // Validated on save against the backend's sentences; any change clears the list.
  useEffect(() => {
    const subscription = form.watch(() => {
      if (Object.keys(form.formState.errors).length > 0) form.clearErrors();
      setServerError(null);
    });
    return () => subscription.unsubscribe();
  }, [form]);

  const role = form.watch("role");
  const hint = PARTY_ROLE_HINTS[role];
  const idPrefix = partyUuid ? `party-${partyUuid}` : "party-new";
  // A person never acts for themselves.
  const actsFor = (actsForOptions ?? []).filter((option) => option.value !== partyUuid);

  const submit = form.handleSubmit((v) => {
    setServerError(null);
    void onSave(
      {
        role: v.role,
        name: v.name.trim() || null,
        organization: v.organization.trim() || null,
        phoneOrEmail: v.phoneOrEmail.trim() || null,
        reference: v.reference.trim() || null,
        representsPartyUuid: v.representsPartyUuid === NOBODY ? null : v.representsPartyUuid,
        claimUuid: v.claimUuid === WHOLE_FILE ? null : v.claimUuid,
      },
      partyUuid,
      { close: onDone, fail: setServerError },
    );
  });

  const errors = [
    ...Object.values(form.formState.errors).map((e) =>
      typeof e?.message === "string" ? e.message : null,
    ),
    serverError,
  ];
  const errorList = [...new Set(errors.filter((e): e is string => Boolean(e)))];

  return (
    <form
      aria-label={partyUuid ? "Edit a person" : "Add a person"}
      className="flex flex-col gap-3"
      onSubmit={submit}
      noValidate
    >
      <Field label="Role" htmlFor={`${idPrefix}-role`}>
        <Controller
          control={form.control}
          name="role"
          render={({ field }) => (
            <Select value={field.value || undefined} onValueChange={field.onChange}>
              <SelectTrigger id={`${idPrefix}-role`} className={cn(inputClass, "w-full")}>
                <SelectValue placeholder="Choose" />
              </SelectTrigger>
              <SelectContent>
                {roleOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </Field>
      {hint ? <p className="text-[13px] text-accent-orange">{hint}</p> : null}
      <Field label="Name" htmlFor={`${idPrefix}-name`}>
        <Input id={`${idPrefix}-name`} className={inputClass} {...form.register("name")} />
      </Field>
      <Field label="Company or agency" htmlFor={`${idPrefix}-organization`}>
        <Input
          id={`${idPrefix}-organization`}
          className={inputClass}
          {...form.register("organization")}
        />
      </Field>
      <Field label="Phone or email" htmlFor={`${idPrefix}-contact`}>
        <Input
          id={`${idPrefix}-contact`}
          className={inputClass}
          {...form.register("phoneOrEmail")}
        />
      </Field>
      {withReference ? (
        <Field label="Reference" htmlFor={`${idPrefix}-reference`}>
          <Input
            id={`${idPrefix}-reference`}
            placeholder="Claim or case number"
            className={inputClass}
            {...form.register("reference")}
          />
        </Field>
      ) : null}
      {actsFor.length > 0 ? (
        <Field label="Acts for" htmlFor={`${idPrefix}-represents`}>
          <Controller
            control={form.control}
            name="representsPartyUuid"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id={`${idPrefix}-represents`} className={cn(inputClass, "w-full")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NOBODY}>Nobody in this file</SelectItem>
                  {actsFor.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
      ) : null}
      {partyUuid === null && forOptions ? (
        <Field label="For" htmlFor={`${idPrefix}-for`}>
          <Controller
            control={form.control}
            name="claimUuid"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id={`${idPrefix}-for`} className={cn(inputClass, "w-full")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={WHOLE_FILE}>The whole file</SelectItem>
                  {forOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
      ) : null}
      {errorList.length > 0 ? (
        <ul role="alert" className="list-disc pl-5 text-[13px]/5 text-accent-red">
          {errorList.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {partyUuid ? "Save" : "Add"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={onDone}
          disabled={pending}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** A labelled form field: 13px secondary label above the control. */
function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px]/5 text-label-secondary">
        {label}
      </label>
      {children}
    </div>
  );
}
