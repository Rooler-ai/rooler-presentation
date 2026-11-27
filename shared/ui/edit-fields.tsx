"use client";

import { useController, type Control, type FieldPath, type FieldValues } from "react-hook-form";

import { cn } from "@/shared/lib/cn";
import { TRI_STATE_OPTIONS } from "@/shared/lib/tri-state";
import { DateField } from "./date-field";
import { EntitySelect, type EntityOption, type EntityType } from "./entity-select";
import { ManagerSelect } from "./manager-select";
import {
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
} from "./floating-label-field";
import { FormControl, FormField, FormItem, FormMessage } from "./components/form";
import { Input } from "./components/input";
import { PhoneField } from "./components/phone-field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "./components/select";
import { Switch } from "./components/switch";
import { Textarea } from "./components/textarea";
import { TimePicker } from "./components/time-picker";

/**
 * Float-label form fields of detail-page edit modes (Figma 1660:118675) — the
 * shared FloatingLabel canon wrapped once per input kind so edit cards stay
 * declarative. Consumers: driver & truck detail edit modes.
 */

const inputClass = floatingFieldInputClassName;
const selectClass = floatingFieldSelectClassName;

/**
 * `Boolean(field.value)` reads a legitimate `0` (e.g. a Min/Max Photos count)
 * as empty, so the field never picks up its floated-label padding and the
 * resting label overlaps the digit once the field is blurred. `""`/`null`/
 * `undefined` are the only real "empty" states.
 */
function hasFieldValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== "";
}

type BaseProps<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  disabled?: boolean;
  /**
   * Marks the label with a red asterisk. Indicative only — the rule itself
   * lives in the schema, so a field is never required *because* of this flag.
   */
  required?: boolean;
};

/** Label text plus the required marker, for the float-label slot. */
function FieldLabel({ label, required }: { label: string; required?: boolean }) {
  return (
    <>
      {label}
      {required ? <span className="text-accent-red"> *</span> : null}
    </>
  );
}

export function EditTextField<T extends FieldValues>({
  control,
  name,
  label,
  disabled,
  required,
  inputMode,
  sanitize,
  placeholder,
}: BaseProps<T> & {
  inputMode?: "decimal" | "numeric";
  /** Rewrites each keystroke before it reaches the form (e.g. digit-only). */
  sanitize?: (raw: string) => string;
  /**
   * A hint inside the empty field (quaternary, regular) — the label then stays
   * floated at the top, as the frames draw an empty field with an example
   * (Figma 5588:83295: "Employer name" over "Name").
   */
  placeholder?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="group relative min-w-0 flex-1 grid-cols-1">
          <FloatingLabel floated={hasFieldValue(field.value) || Boolean(placeholder)}>
            <FieldLabel label={label} required={required} />
          </FloatingLabel>
          <FormControl>
            <Input
              {...field}
              disabled={disabled}
              inputMode={inputMode}
              placeholder={placeholder}
              onChange={(e) => field.onChange(sanitize ? sanitize(e.target.value) : e.target.value)}
              className={cn(
                inputClass,
                (hasFieldValue(field.value) || placeholder) && floatingFieldFloatedPadding,
                placeholder && "placeholder:font-normal placeholder:text-label-quaternary",
              )}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function EditPhoneField<T extends FieldValues>({
  control,
  name,
  label,
  disabled,
  required,
}: BaseProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="group relative min-w-0 flex-1 grid-cols-1">
          <FloatingLabel floated={Boolean(field.value)}>
            <FieldLabel label={label} required={required} />
          </FloatingLabel>
          <FormControl>
            <PhoneField
              {...field}
              placeholder=""
              disabled={disabled}
              className={cn(inputClass, field.value && floatingFieldFloatedPadding)}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export interface EditSelectOption {
  value: string;
  label: string;
  /** Shown greyed out and can't be picked — say why in its group's `note`. */
  disabled?: boolean;
}

/** A labelled block of options in `EditSelectField` (`groups`). */
export interface EditSelectGroup {
  label: string;
  options: ReadonlyArray<EditSelectOption>;
  /** One muted line under the group's options — e.g. why some are disabled. */
  note?: string;
}

/**
 * A float-label select. `options` is a flat list; `groups` (instead) draws
 * labelled blocks with separators between them, for lists whose labels only
 * read right inside their group (two "Other" entries).
 */
export function EditSelectField<T extends FieldValues>({
  control,
  name,
  label,
  options,
  groups,
  disabled,
  required,
}: BaseProps<T> &
  (
    | { options: ReadonlyArray<EditSelectOption>; groups?: never }
    | { groups: ReadonlyArray<EditSelectGroup>; options?: never }
  )) {
  const all = groups ? groups.flatMap((group) => group.options) : (options ?? []);
  const item = (option: EditSelectOption) => (
    <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
      {option.label}
    </SelectItem>
  );
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="group relative min-w-0 flex-1 grid-cols-1">
          <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false} trailingIcon>
            <FieldLabel label={label} required={required} />
          </FloatingLabel>
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <FormControl>
              <SelectTrigger
                className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
              >
                {/* The label is rendered here so a long one ends in "…": the
                    value slot is a flex box, where a bare text node only clips. */}
                <SelectValue>
                  {field.value ? (
                    <span className="min-w-0 truncate">
                      {all.find((option) => option.value === field.value)?.label ?? field.value}
                    </span>
                  ) : null}
                </SelectValue>
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {groups
                ? groups.map((group, index) => (
                    <SelectGroup key={group.label}>
                      {index > 0 ? <SelectSeparator /> : null}
                      <SelectLabel>{group.label}</SelectLabel>
                      {group.options.map(item)}
                      {group.note ? (
                        <p className="max-w-80 py-1.5 ps-8 pe-2 text-xs text-label-tertiary">
                          {group.note}
                        </p>
                      ) : null}
                    </SelectGroup>
                  ))
                : all.map(item)}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/**
 * A nullable boolean as a Yes / No / Unknown select — "Unknown" is a real
 * option, so the user can return to it. The form value is a `TriState`
 * (`@/shared/lib/tri-state`: `toTriState` seeds it, `fromTriState` turns it
 * back into `true | false | null`, the schema is `z.enum(TRI_STATE_VALUES)`).
 */
export function EditTriStateField<T extends FieldValues>(props: BaseProps<T>) {
  return <EditSelectField {...props} options={TRI_STATE_OPTIONS} />;
}

export function EditDateField<T extends FieldValues>({
  control,
  name,
  label,
  min,
  max,
  disabled,
  required,
  hideIcon = false,
}: BaseProps<T> & { min?: string; max?: string; hideIcon?: boolean }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="group relative min-w-0 flex-1 grid-cols-1">
          <FloatingLabel
            floated={Boolean(field.value)}
            floatOnFocus={false}
            trailingIcon={!hideIcon}
          >
            <FieldLabel label={label} required={required} />
          </FloatingLabel>
          <FormControl>
            <DateField
              value={field.value}
              onChange={field.onChange}
              min={min}
              max={max}
              disabled={disabled}
              placeholder=""
              iconPosition={hideIcon ? "none" : "end"}
              className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/**
 * Time twin of {@link EditDateField} — a picker, not a text box, so the value
 * that reaches the backend is always `HH:MM`.
 */
export function EditTimeField<T extends FieldValues>({
  control,
  name,
  label,
  disabled,
  required,
}: BaseProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="group relative min-w-0 flex-1 grid-cols-1">
          <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false} trailingIcon>
            <FieldLabel label={label} required={required} />
          </FloatingLabel>
          <FormControl>
            <TimePicker
              value={field.value}
              onChange={field.onChange}
              disabled={disabled}
              placeholder=""
              iconPosition="end"
              className={cn(selectClass, "font-medium", field.value && floatingFieldFloatedPadding)}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function EditEntityField<T extends FieldValues>({
  control,
  name,
  label,
  entityType,
  params,
  disabled,
  required,
  onSelect,
  selectedLabel,
}: BaseProps<T> & {
  entityType: EntityType;
  /** Source-specific options (e.g. `{ showHeld: "truck" }` on drivers). */
  params?: Record<string, unknown>;
  /** The picked option itself (its `company`, say), next to the field's uuid — see `EntitySelect`. */
  onSelect?: (option: EntityOption | null) => void;
  /** The current value's label when the source can't resolve it (a deleted row) — see `EntitySelect`. */
  selectedLabel?: string | null;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="group relative min-w-0 flex-1 grid-cols-1">
          <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false} trailingIcon>
            <FieldLabel label={label} required={required} />
          </FloatingLabel>
          <FormControl>
            <EntitySelect
              entityType={entityType}
              params={params}
              value={field.value || null}
              onChange={(uuid) => field.onChange(uuid ?? "")}
              onSelect={onSelect}
              selectedLabel={selectedLabel}
              disabled={disabled}
              // Offering "None" on a field the schema insists on would only
              // hand the user a way to fail their own form.
              allowNone={!required}
              placeholder=""
              className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/**
 * "Dispatcher or team" in the float-label canon — one control over TWO form
 * fields (`dispatcherName` / `teamName`), each a uuid string (`""` when
 * unset, the same convention as `EditEntityField`). Picking in one mode
 * writes that field and blanks the other, so the form never carries both.
 * Consumers map `""` to an explicit `null` on the wire when the API needs a
 * clear (`managing_team_uuid: null`).
 */
export function EditManagerField<T extends FieldValues>({
  control,
  dispatcherName,
  teamName,
  label,
  disabled,
  required,
  companyUuids,
}: Omit<BaseProps<T>, "name"> & {
  dispatcherName: FieldPath<T>;
  teamName: FieldPath<T>;
  /** The row's company — see `ManagerSelect.companyUuids`. */
  companyUuids?: readonly string[] | null;
}) {
  return (
    <FormField
      control={control}
      name={dispatcherName}
      render={({ field: dispatcherField }) => (
        <EditManagerFieldBody
          control={control}
          teamName={teamName}
          dispatcherValue={dispatcherField.value}
          onDispatcherChange={dispatcherField.onChange}
          label={label}
          disabled={disabled}
          required={required}
          companyUuids={companyUuids}
        />
      )}
    />
  );
}

/* The second field is subscribed inside the first one's render so both stay
   under a single `FormItem` (label, control id, message) — `FormField` only
   provides context for one name. */
function EditManagerFieldBody<T extends FieldValues>({
  control,
  teamName,
  dispatcherValue,
  onDispatcherChange,
  label,
  disabled,
  required,
  companyUuids,
}: {
  control: Control<T>;
  teamName: FieldPath<T>;
  dispatcherValue: unknown;
  onDispatcherChange: (value: string) => void;
  label: string;
  disabled?: boolean;
  required?: boolean;
  companyUuids?: readonly string[] | null;
}) {
  const {
    field: teamField,
    fieldState: { error: teamError },
  } = useController({ control, name: teamName });

  const value = {
    dispatcherUuid: (dispatcherValue as string | null | undefined) || null,
    teamUuid: (teamField.value as string | null | undefined) || null,
  };
  const floated = Boolean(value.dispatcherUuid || value.teamUuid);

  return (
    <FormItem className="group relative min-w-0 flex-1 grid-cols-1">
      <FloatingLabel floated={floated} floatOnFocus={false} trailingIcon>
        <FieldLabel label={label} required={required} />
      </FloatingLabel>
      <FormControl>
        <ManagerSelect
          value={value}
          onChange={(next) => {
            onDispatcherChange(next.dispatcherUuid ?? "");
            teamField.onChange(next.teamUuid ?? "");
          }}
          disabled={disabled}
          allowNone={!required}
          companyUuids={companyUuids}
          placeholder=""
          className={cn(selectClass, floated && floatingFieldFloatedPadding)}
        />
      </FormControl>
      <FormMessage />
      {/* `FormMessage` only knows the dispatcher field; the team's own error
          (a schema refinement, say) gets the same line. */}
      {teamError?.message ? (
        <p className="text-destructive text-sm">{String(teamError.message)}</p>
      ) : null}
    </FormItem>
  );
}

/**
 * Two half-width fields on one row. `className` retunes the 6px gap.
 *
 * Each field's `FormItem` is a grid, and a plain grid column never shrinks
 * below its content — a long select or date value used to push its half into
 * the neighbour. The fields above set `grid-cols-1` (a `minmax(0, 1fr)` track)
 * so each half holds its width and the text ellipsizes instead.
 */
/**
 * A boolean as a 50px bordered row — label on the left, switch on the right
 * (Figma 4323:85054, the "Active" / "Show Email" rows of the create drawer).
 * Same frame as the float-label inputs, so it stacks with them in one column.
 * The switch is the app's standard 44×24 one, not the 48×30 of the mockup — the
 * larger size read as oversized next to every other switch in the product.
 */
export function EditSwitchField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
}: Omit<BaseProps<T>, "required"> & {
  /** A second muted line under the label (Figma 4323:85054's "Active" / "Required" rows). */
  description?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem
          className={cn(
            "flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3",
            description ? "min-h-16 py-2.5" : "min-h-[50px]",
          )}
        >
          <div className="flex min-w-0 flex-col justify-center gap-0.5">
            <label
              htmlFor={`${String(name)}-switch`}
              className="min-w-0 truncate text-sm font-medium text-label"
            >
              {label}
            </label>
            {description ? (
              <p className="text-xs/4 font-medium text-label-secondary">{description}</p>
            ) : null}
          </div>
          <FormControl>
            <Switch
              id={`${String(name)}-switch`}
              checked={Boolean(field.value)}
              onCheckedChange={field.onChange}
              disabled={disabled}
            />
          </FormControl>
        </FormItem>
      )}
    />
  );
}

/**
 * The look of the canon's textarea, for a textarea that is not a form field of
 * its own (a row whose values are written with `setValue`, see the create-load
 * waypoints).
 */
export const editTextareaClass =
  "h-[110px] resize-none rounded-[14px] border-line bg-surface p-3 text-sm font-medium text-label shadow-none placeholder:text-label-secondary";

/**
 * The 110px free-text box of the same forms (Figma 4323:85059 "Notes"). A
 * placeholder rather than a float label: the design keeps it at the top-left
 * and the box never has a "floated" state. With `placeholder` it is the
 * float-label field grown tall instead — the label at the top over a
 * quaternary hint (Figma 5602:83969 "Notes (optional)" over "Who answered and
 * how"); `className` sets its height.
 */
export function EditTextareaField<T extends FieldValues>({
  control,
  name,
  label,
  disabled,
  placeholder,
  className,
}: Omit<BaseProps<T>, "required"> & { placeholder?: string; className?: string }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={cn("min-w-0 flex-1 grid-cols-1", placeholder && "group relative")}>
          {placeholder ? (
            <FloatingLabel floated>
              <FieldLabel label={label} />
            </FloatingLabel>
          ) : null}
          <FormControl>
            <Textarea
              {...field}
              value={field.value ?? ""}
              disabled={disabled}
              placeholder={placeholder ?? label}
              aria-label={placeholder ? undefined : label}
              className={cn(
                editTextareaClass,
                placeholder &&
                  "rounded-xl px-3 pt-[22px] pb-2 placeholder:font-normal placeholder:text-label-quaternary",
                className,
              )}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function EditFieldRow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("flex gap-1.5", className)}>{children}</div>;
}
