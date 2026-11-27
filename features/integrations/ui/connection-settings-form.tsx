"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useForm, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { ComboboxSelector } from "@/shared/ui/components/combobox-selector";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  useFormField,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { HintTooltip } from "@/shared/ui/hint-tooltip";
import { IconAlertTriangle, IconChevronDown, IconRefreshCw } from "@/shared/ui/icons";
import { TruncatedText } from "@/shared/ui/truncated-text";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import type { ConnectionRead } from "../api/integrations-requests";
import {
  useFetchConnection,
  useSettingOptions,
  useUpdateConnectionMutation,
  type SettingOptionsList,
} from "../hooks";
import { resolveIntegrationsError } from "../lib/errors";
import { optionsFailureReason, optionsWithCurrent } from "../lib/setting-options";
import {
  buildCredentialsPatch,
  buildSectionPatch,
  buildSettingsFormSchema,
  sectionChanged,
  settingsCards,
  settingsFormDefaults,
  type SettingField,
  type SettingsFormValues,
} from "../lib/settings-schema";

/**
 * The form's grid, from `sm` up: a label column as wide as the longest label
 * of the whole form, then the 254px control column, then the rest. Every card
 * and every row is a subgrid of it (`SUBGRID_CLASS`), so a label stays on one
 * line and every control — whichever card it is in — starts on the same
 * vertical line, right after the longest label. The column never takes more
 * than half of the form: a label longer than that goes on to a second line
 * instead of pushing the controls off to the far side. Below `sm` it is a
 * plain stack, label over control.
 */
const FORM_GRID_CLASS =
  "flex flex-col gap-2 sm:grid sm:grid-cols-[fit-content(50%)_254px_minmax(0,1fr)] sm:gap-x-4";

/**
 * How a label keeps its ⓘ: the label's last line ends in 22px of padding — the
 * 6px gap and the 16px glyph — and the glyph, pulled back by its own width,
 * sits in that padding. It adds nothing to the line's length, so it can never
 * be the thing that wraps: it ends the label's last line, right after its last
 * word, however the text breaks. (A no-break space does not do it — a line may
 * still break in front of an inline box.)
 */
const LABEL_WITH_HINT_CLASS = "pr-[22px]";
const HINT_IN_LABEL_CLASS = "-ml-4 align-middle";

/** A card, its body or a row: spans the form's grid and hands its columns down. */
const SUBGRID_CLASS = "sm:col-span-full sm:grid sm:grid-cols-subgrid";

/** The 40px / radius-12 input of the design (Figma 4763:96355). */
const CONTROL_CLASS =
  "h-10 w-full rounded-xl border-line bg-surface px-3 text-sm font-medium text-label shadow-none placeholder:text-label-tertiary";

interface ConnectionSettingsFormProps {
  connection: ConnectionRead;
  /** `connectionFormFields(connection)`: connect fields, settings, then credentials. */
  fields: SettingField[];
  /** The connect and setting rows (`config` / `settings`). */
  canEditSettings: boolean;
  /** The secret rows — see `canUpdateCredentials`. */
  canEditCredentials: boolean;
}

/**
 * The connection's rows in titled cards (Figma 4763:96347): "Auth" — the connect
 * fields and secrets (`auth`); the settings (`capabilities`), one card per
 * `group` the catalog names ("Sync", "Account mapping", "Item mapping") and
 * "Capabilities" for the rest; "Advanced" — the rows of either half flagged
 * `advanced` (`settingsCards`). An empty card is left out. Values come from
 * `auth.config` and `capabilities.effective_settings`, secrets start blank. The
 * design has no button at rest: Save / Discard show up once something is
 * edited, and Save sends only the halves that changed — the whole `config`, the
 * whole `settings`, the secrets that were typed (see `lib/settings-schema`).
 *
 * A row with a list of its own (a QuickBooks account) is a dropdown over that
 * list, read when the form opens (`useSettingOptions`); its card carries the
 * refresh that reads the lists again.
 */
export function ConnectionSettingsForm({
  connection,
  fields,
  canEditSettings,
  canEditCredentials,
}: ConnectionSettingsFormProps) {
  const mutation = useUpdateConnectionMutation();
  const fetchConnection = useFetchConnection();
  const optionLists = useSettingOptions(connection.uuid, fields);
  const schema = useMemo(() => buildSettingsFormSchema(fields), [fields]);
  const authConfig = connection.auth?.config;
  const effectiveSettings = connection.capabilities?.effective_settings;
  const defaults = useMemo(
    () => settingsFormDefaults(fields, { config: authConfig, effectiveSettings }),
    [fields, authConfig, effectiveSettings],
  );

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  // A refetch (after a save, or someone else's edit) is the new baseline;
  // whatever the user is still typing survives it.
  useEffect(() => {
    form.reset(defaults, { keepDirtyValues: true });
  }, [form, defaults]);

  // The whole submit, not just the PATCH: a save first re-reads the row.
  const isSaving = mutation.isPending || form.formState.isSubmitting;
  const canEdit = canEditSettings || canEditCredentials;
  const isDisabled = (field: SettingField) =>
    isSaving || !(field.secret ? canEditCredentials : canEditSettings);
  const cards = useMemo(() => settingsCards(fields), [fields]);

  // The card's refresh. A list that was on screen stays there when the re-read
  // fails, so the toast is the only sign that nothing new came back.
  const refreshLists = async (rows: SettingField[]) => {
    const failure = await optionLists.refresh(rows);
    if (failure) showApiErrorToast(failure, "Couldn't refresh the lists.");
  };

  const onSubmit = form.handleSubmit(async (values) => {
    const dirty = new Set(Object.keys(form.formState.dirtyFields));
    const configChanged = sectionChanged(fields, "config", dirty);
    const settingsChanged = sectionChanged(fields, "settings", dirty);
    const credentials = buildCredentialsPatch(fields, values);
    // A secret of only spaces is dirty yet sends nothing — don't PATCH `{}`.
    if (!configChanged && !settingsChanged && Object.keys(credentials).length === 0) {
      form.reset(defaults);
      return;
    }
    try {
      // Each half replaces its whole object, and the row can change while this
      // page stays open — the Rooler bot writes `language` / `active_organization_uuid`
      // / `active_company_uuid` itself. So the changed fields go over the row as it is now, not as loaded.
      const current =
        configChanged || settingsChanged ? await fetchConnection(connection.uuid) : connection;
      await mutation.mutateAsync({
        uuid: connection.uuid,
        payload: {
          ...(configChanged
            ? { config: buildSectionPatch(fields, "config", current.auth?.config, values, dirty) }
            : {}),
          ...(settingsChanged
            ? {
                settings: buildSectionPatch(
                  fields,
                  "settings",
                  current.capabilities?.settings,
                  values,
                  dirty,
                  current.capabilities?.default_settings,
                ),
              }
            : {}),
          ...(Object.keys(credentials).length > 0 ? { credentials } : {}),
        },
      });
      // Secrets are write-only: once saved they go back to blank.
      form.reset(
        Object.fromEntries(
          fields.map((field) => [field.name, field.secret ? "" : values[field.name]]),
        ) as SettingsFormValues,
      );
      showSuccessToast("Settings saved.");
    } catch (error) {
      logger.captureException(error, { source: "integrations/save-settings" });
      showErrorToast(resolveIntegrationsError(error, "Couldn't save the settings"));
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className={FORM_GRID_CLASS}>
        {cards.map((card, index) => {
          const listed = card.rows.filter((field) => field.optionsPath);
          // The rows whose list could not be read — text boxes over the stored
          // id until it can. Said once per card, not under every row.
          const unlisted = listed.filter((field) => optionLists.listFor(field).isError);
          return (
            // A catalog group may repeat a fixed title ("Advanced") — the position tells them apart.
            <SettingsCard
              key={`${index}:${card.title}`}
              title={card.title}
              action={
                listed.length > 0 ? (
                  <RefreshListsButton
                    isRefreshing={optionLists.isRefreshing(listed)}
                    onRefresh={() => void refreshLists(listed).catch(logger.captureException)}
                  />
                ) : null
              }
            >
              {unlisted[0] ? (
                <ListsUnavailableNotice
                  error={optionLists.listFor(unlisted[0]).error}
                  isRetrying={optionLists.isRefreshing(unlisted)}
                  onRetry={() => void optionLists.refresh(unlisted).catch(logger.captureException)}
                />
              ) : null}
              {card.rows.map((field) => (
                <SettingRow
                  key={field.name}
                  control={form.control}
                  field={field}
                  disabled={isDisabled(field)}
                  list={optionLists.listFor(field)}
                />
              ))}
            </SettingsCard>
          );
        })}

        {canEdit && form.formState.isDirty ? (
          <div className="flex justify-end gap-2 sm:col-span-full">
            <Button
              type="button"
              variant="ghost"
              className="h-9 rounded-[10px]"
              disabled={isSaving}
              onClick={() => form.reset(defaults)}
            >
              Discard
            </Button>
            <Button type="submit" className="h-9 rounded-[10px]" disabled={isSaving}>
              {isSaving ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : null}
              Save
            </Button>
          </div>
        ) : null}
      </form>
    </Form>
  );
}

/** One titled card: a grey title bar — with an optional action at its right — over its rows (Figma 4763:96347). */
function SettingsCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className={cn("overflow-hidden rounded-xl border border-line bg-surface", SUBGRID_CLASS)}
    >
      <div className="flex items-center justify-between gap-2 bg-surface-card px-4 py-2 sm:col-span-full">
        <h2 className="text-base/[22px] font-semibold text-label">{title}</h2>
        {action}
      </div>
      <div className={cn("flex flex-col gap-y-2 p-4", SUBGRID_CLASS)}>{children}</div>
    </section>
  );
}

/**
 * Reads a card's lists again — the way to an account or item added in the
 * provider while the form was open. 28px in a 22px line: the negative margin
 * keeps the title bar at its height.
 */
function RefreshListsButton({
  isRefreshing,
  onRefresh,
}: {
  isRefreshing: boolean;
  onRefresh: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onRefresh}
      disabled={isRefreshing}
      aria-label="Refresh the lists"
      title="Refresh the lists"
      className="-my-[3px] flex size-7 shrink-0 items-center justify-center rounded-lg text-label-secondary transition-colors hover:bg-surface-secondary hover:text-label disabled:pointer-events-none"
    >
      <IconRefreshCw className={cn("size-4", isRefreshing && "animate-spin")} />
    </button>
  );
}

/**
 * Heads a card whose lists could not be read: its dropdowns are text boxes over
 * the stored ids until they can, so the form stays usable — a saved "57" is
 * still there to see, and an id can still be typed. Where the backend says why
 * (the connection is not active, or was never completed with the provider and
 * has to be made again; the provider refused or did not answer) its sentence
 * leads — it is the one that tells the user what to do (`optionsFailureReason`).
 */
function ListsUnavailableNotice({
  error,
  isRetrying,
  onRetry,
}: {
  error: unknown;
  isRetrying: boolean;
  onRetry: () => void;
}) {
  // The read's error is cleared while it is tried again; the sentence stays put.
  const [lastError, setLastError] = useState(error);
  if (error != null && error !== lastError) setLastError(error);

  return (
    <div className="flex items-start gap-2 rounded-xl bg-surface-secondary px-3 py-2 text-sm/5 text-label-secondary sm:col-span-full">
      <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-orange" aria-hidden />
      <div className="flex min-w-0 flex-col">
        {/* The provider's own refusal can be a page of raw payload: two lines, the rest on hover. */}
        <TruncatedText lines={2} className="break-words">
          {optionsFailureReason(lastError) ?? "Couldn't load the lists."}
        </TruncatedText>
        <p>
          The fields below hold the saved ids — they can still be edited.{" "}
          <button
            type="button"
            onClick={onRetry}
            disabled={isRetrying}
            className="font-medium text-primary hover:underline disabled:pointer-events-none disabled:opacity-60"
          >
            {isRetrying ? "Trying…" : "Try again"}
          </button>
        </p>
      </div>
    </div>
  );
}

interface SettingRowProps {
  control: Control<SettingsFormValues>;
  field: SettingField;
  disabled: boolean;
  /** The row's own list — only an `optionsPath` row has one. */
  list: SettingOptionsList;
}

/**
 * One label-left / control-right row (Figma 4763:96458; with help 4763:96351),
 * laid on the form's grid (`FORM_GRID_CLASS`): the label on one line in the
 * shared label column, then the 254px control. The frame draws that column
 * 200px wide around its own short labels; ours come from the catalog and run
 * longer, so the column takes the longest of them — up to half of the form,
 * past which a label wraps. A row's help is the ⓘ at the end of its label
 * (7259:88264; the design draws the glyph turned over): after the last word,
 * on the last line when the label wraps. It shows on hover or focus, so a row
 * is one control tall. The label stays level with the control's own 40px: a
 * taller control (the checklist) or an error under it never moves it.
 */
function SettingRow({ control: formControl, field, disabled, list }: SettingRowProps) {
  const help =
    field.help ?? (field.secret ? "Saved and hidden. Type a new value to replace it." : undefined);
  // The list could not be read: the row stays usable as a text box over the
  // stored id — the card says why (`ListsUnavailableNotice`).
  const listUnavailable = Boolean(field.optionsPath) && list.isError;

  return (
    <FormField
      control={formControl}
      name={field.name}
      render={({ field: control }) => (
        <FormItem
          className={cn("flex flex-col gap-x-4 gap-y-1.5 sm:items-start sm:gap-y-0", SUBGRID_CLASS)}
        >
          <div className="min-w-0 sm:flex sm:min-h-10 sm:items-center">
            {/* One run of text: the ⓘ is the last thing on the label's last
                line. It sits beside the <label>, not inside it — a click on it
                must not reach the control, nor its text join the field's name. */}
            <div className="min-w-0 text-sm/5">
              <FormLabel
                className={cn("text-sm/5 font-medium text-label", help && LABEL_WITH_HINT_CLASS)}
              >
                {field.label}
                {field.required ? <span aria-hidden> *</span> : null}
              </FormLabel>
              {help ? (
                <HintTooltip
                  text={help}
                  iconClassName="rotate-180"
                  className={HINT_IN_LABEL_CLASS}
                />
              ) : null}
            </div>
            {/* The tooltip is for the eye. A control inside `FormControl` (the
                select, a switch, the checklist, a text box) names this as its
                `aria-describedby`, so the help is read out when it is focused;
                the list dropdown's trigger takes only an id — there the ⓘ, one
                Tab before it, is what reads the help out. */}
            {help ? <FormDescription className="sr-only">{help}</FormDescription> : null}
          </div>
          <div className="flex w-full min-w-0 flex-col gap-1">
            {field.type === "multiselect" ? (
              <ChoiceChecklist
                field={field}
                value={control.value}
                onChange={control.onChange}
                disabled={disabled}
              />
            ) : field.choices ? (
              <Select
                value={String(control.value ?? "")}
                onValueChange={control.onChange}
                disabled={disabled}
              >
                <FormControl>
                  <SelectTrigger icon={IconChevronDown} className={cn(CONTROL_CLASS, "py-0")}>
                    <SelectValue placeholder={`Select ${field.label.toLowerCase()}`} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {field.choices.map((choice) => (
                    <SelectItem key={String(choice.value)} value={String(choice.value)}>
                      {choice.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : field.optionsPath && !listUnavailable ? (
              <OptionsSelect
                field={field}
                value={String(control.value ?? "")}
                onChange={control.onChange}
                disabled={disabled}
                list={list}
              />
            ) : field.type === "boolean" ? (
              <label
                className={cn(
                  "flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3",
                  disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
                )}
              >
                <FormControl>
                  <Checkbox
                    checked={control.value === true}
                    onCheckedChange={(next) => control.onChange(next === true)}
                    disabled={disabled}
                    className="size-4"
                  />
                </FormControl>
                <span className="text-sm font-medium text-label">Allow</span>
              </label>
            ) : (
              <FormControl>
                <Input
                  name={control.name}
                  ref={control.ref}
                  type={field.secret ? "password" : "text"}
                  autoComplete={field.secret ? "new-password" : "off"}
                  value={String(control.value ?? "")}
                  onChange={control.onChange}
                  onBlur={control.onBlur}
                  disabled={disabled}
                  inputMode={
                    field.type === "integer"
                      ? "numeric"
                      : field.type === "number"
                        ? "decimal"
                        : undefined
                  }
                  placeholder={
                    field.secret
                      ? "••••••••"
                      : field.type === "integer" || field.type === "number"
                        ? "Number"
                        : listUnavailable
                          ? "Id"
                          : "Text"
                  }
                  className={CONTROL_CLASS}
                />
              </FormControl>
            )}
            <FormMessage />
          </div>
        </FormItem>
      )}
    />
  );
}

/**
 * A setting picked from a list the provider keeps (`options_path`): shows the
 * name, holds the id. Searchable — a chart of accounts runs to hundreds of
 * rows. "Not set" clears the override; a stored id the list no longer has
 * stays selected as itself (`optionsWithCurrent`).
 */
function OptionsSelect({
  field,
  value,
  onChange,
  disabled,
  list,
}: {
  field: SettingField;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  list: SettingOptionsList;
}) {
  const { formItemId } = useFormField();
  const options = useMemo(
    () =>
      // Nothing to name the stored id with yet — the trigger reads "Loading…" instead.
      list.isLoading
        ? []
        : optionsWithCurrent(list.options, value).map((option) => ({
            value: option.id,
            label: option.name,
            hint: option.hint,
          })),
    [list.isLoading, list.options, value],
  );

  return (
    <ComboboxSelector
      triggerId={formItemId}
      value={value === "" ? null : value}
      onChange={(next) => onChange(next ?? "")}
      options={options}
      enableLocalFilter
      allowNone
      noneLabel="Not set"
      placeholder={list.isLoading ? "Loading…" : `Select ${field.label.toLowerCase()}`}
      searchPlaceholder="Search…"
      emptyMessage="Nothing found."
      disabled={disabled || list.isLoading}
      className={cn(CONTROL_CLASS, "hover:bg-surface")}
    />
  );
}

/**
 * A `multiselect` setting: a checkbox per choice, holding the picked ones in the
 * choices' own order. None checked is a real answer, saved as an empty list.
 */
function ChoiceChecklist({
  field,
  value,
  onChange,
  disabled,
}: {
  field: SettingField;
  value: SettingsFormValues[string];
  onChange: (value: string[]) => void;
  disabled: boolean;
}) {
  const choices = (field.choices ?? []).map((choice) => ({
    value: String(choice.value),
    label: choice.label,
  }));
  const picked = new Set(Array.isArray(value) ? value : []);
  const toggle = (choice: string, on: boolean) => {
    const next = new Set(picked);
    if (on) next.add(choice);
    else next.delete(choice);
    onChange(choices.map((item) => item.value).filter((item) => next.has(item)));
  };

  return (
    <FormControl>
      <div
        role="group"
        aria-label={field.label}
        className="flex flex-col rounded-xl border border-line bg-surface px-3 py-1"
      >
        {choices.map((choice) => (
          <label
            key={choice.value}
            className={cn(
              "flex min-h-8 items-center gap-2",
              disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
            )}
          >
            <Checkbox
              checked={picked.has(choice.value)}
              onCheckedChange={(next) => toggle(choice.value, next === true)}
              disabled={disabled}
              className="size-4"
            />
            <span className="text-sm font-medium text-label">{choice.label}</span>
          </label>
        ))}
      </div>
    </FormControl>
  );
}
