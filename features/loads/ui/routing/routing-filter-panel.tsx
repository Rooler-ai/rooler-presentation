"use client";

import { useEffect, useMemo, useState, type InputEvent, type ReactNode } from "react";

import { useDebouncedValue } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { titleCase } from "@/shared/lib/format";
import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";
import {
  ChipsInput,
  FloatingLabel,
  PillTabs,
  SegmentedControl,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldMultiClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { Input } from "@/shared/ui/components/input";
import MultipleSelector, { type Option } from "@/shared/ui/components/multiselect";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";
import {
  IconChevronDown,
  IconCurrencyDollarCircle,
  IconFuel,
  IconPlus,
  IconXClose,
} from "@/shared/ui/icons";

import { useFuelNetworksQuery } from "../../hooks";
import {
  DEFAULT_PURCHASE_STEPS,
  FUEL_PLAN_FROM,
  hasNoFuelStops,
  MAX_PURCHASE_STEPS,
  parseFuelNumber,
  type FuelPlanFrom,
  type RouteFuelInputs,
} from "../../lib/route-fuel-inputs";
import type { LoadTrip } from "../../model/types";
import type { RouteProviderRead } from "../../api/trip-route";
import { dash } from "../load-details/formatters";
import { CommittedNumberField } from "./committed-number-field";

/** Dashed rule between the panel's groups (Figma Line 802 / 803). */
function DashedRule() {
  return <div aria-hidden className="w-full border-t border-dashed border-line" />;
}

/** A 50px float-label select (Figma "Input" 181:9451). */
function FloatingSelect({
  label,
  value,
  onValueChange,
  disabled,
  children,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="group relative w-full">
      <FloatingLabel standalone floated={Boolean(value)} floatOnFocus={false} trailingIcon>
        {label}
      </FloatingLabel>
      <Select value={value} onValueChange={onValueChange} disabled={disabled}>
        <SelectTrigger
          aria-label={label}
          className={cn(floatingFieldSelectClassName, value && floatingFieldFloatedPadding)}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  );
}

/**
 * One switch card (Figma 5277:92526): icon, title, the hint that says what the
 * switch costs, and the 48×30 switch. `children` opens under it while on — the
 * Fuel plan card's inputs.
 */
function SwitchCard({
  icon,
  title,
  hint,
  checked,
  onCheckedChange,
  disabled,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex w-full flex-col gap-3 rounded-xl border border-line bg-surface-card p-3">
      <div className="flex w-full items-center gap-3">
        {icon}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm leading-5 font-medium text-label">{title}</span>
          <span className="text-xs leading-4.5 font-medium text-label-secondary">{hint}</span>
        </div>
        <Switch
          size="lg"
          checked={checked}
          onCheckedChange={onCheckedChange}
          aria-label={title}
          disabled={disabled}
        />
      </div>
      {checked ? children : null}
    </div>
  );
}

/** `loves` → "Loves", `ta-petro` → "Ta Petro" — the catalog sends ids, not names. */
const networkLabel = (chain: string) => titleCase(chain.replace(/-/g, "_"));

/** A chip that is not among the options shows its value as is. */
const rawLabel = (item: string) => item;

/** How long the chips must sit still before the choice re-prices every option. */
const CHIPS_COMMIT_MS = 700;

/**
 * A float-label multi-select whose choice re-prices every route option (a
 * corridor query each), so — like the number boxes, which commit on blur — a
 * choice goes out only once the chips stop changing: picking three is one
 * re-price, not three.
 */
function CommittedMultiSelect({
  label,
  options,
  value,
  onCommit,
  emptyText,
  fallbackLabel = rawLabel,
  dropdownSide,
  disabled,
}: {
  label: string;
  options: Option[];
  value: string[];
  onCommit: (values: string[]) => void;
  emptyText: string;
  /** A chip's text while its value is not among the options (still loading). */
  fallbackLabel?: (item: string) => string;
  dropdownSide?: "top" | "bottom";
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const settled = useDebouncedValue(draft, CHIPS_COMMIT_MS);
  // Only a debounce that has caught up with the chips commits — a lagging one
  // would put back what a blur just sent.
  useEffect(() => {
    if (settled.join() === draft.join() && settled.join() !== value.join()) onCommit(settled);
  }, [settled, draft, value, onCommit]);
  /* Leaving the field commits at once: the click that blurs it may be Save,
     or the Fuel plan switch that unmounts the field — neither waits 700 ms. */
  const flush = () => {
    if (draft.join() !== value.join()) onCommit(draft);
  };

  const selected = useMemo<Option[]>(
    () =>
      draft.map(
        (item) =>
          options.find((option) => option.value === item) ?? {
            value: item,
            label: fallbackLabel(item),
          },
      ),
    [draft, options, fallbackLabel],
  );

  return (
    <div className="group relative w-full">
      <FloatingLabel standalone floated={selected.length > 0}>
        {label}
      </FloatingLabel>
      <MultipleSelector
        value={selected}
        options={options}
        onChange={(next) => setDraft(next.map((o) => o.value))}
        // The float label owns the idle text.
        placeholder=""
        hidePlaceholderWhenSelected
        // Each chip removes itself; the corner shows Figma's chevron.
        hideClearAllButton
        inputProps={{ onBlur: flush }}
        dropdownSide={dropdownSide}
        disabled={disabled}
        className={cn(
          floatingFieldMultiClassName,
          selected.length > 0
            ? floatingFieldFloatedPadding
            : "group-focus-within:pt-5.5 group-focus-within:pb-2",
        )}
        emptyIndicator={<p className="py-2 text-center text-sm text-label-tertiary">{emptyText}</p>}
      />
      <IconChevronDown
        aria-hidden
        className="pointer-events-none absolute top-3.75 right-3 size-5 text-label-secondary"
      />
    </div>
  );
}

/** The Fuel networks multi-select — empty means every network. */
function FuelNetworksField({
  value,
  onCommit,
  disabled,
}: {
  value: string[];
  onCommit: (networks: string[]) => void;
  disabled?: boolean;
}) {
  const canReadFuelStops = useCan(PERMISSIONS.FUEL_STOP_READ);
  const { data: networks } = useFuelNetworksQuery();
  /* A chain with no priced station cannot be planned through, so it is shown
     (the dispatcher may be looking for it) but not offered. */
  const options = useMemo<Option[]>(
    () =>
      (networks ?? []).map((network) => ({
        value: network.chain,
        label:
          network.priced_stations > 0
            ? networkLabel(network.chain)
            : `${networkLabel(network.chain)} (no prices)`,
        disable: network.priced_stations === 0,
      })),
    [networks],
  );
  return (
    <CommittedMultiSelect
      label="Fuel networks"
      options={options}
      value={value}
      onCommit={onCommit}
      emptyText={
        !canReadFuelStops
          ? "You don't have access to fuel stops."
          : hasNoFuelStops(networks)
            ? "No fuel stops yet — import them on Fuel Stops."
            : "No networks found."
      }
      fallbackLabel={networkLabel}
      disabled={disabled}
    />
  );
}

const STATE_OPTIONS: Option[] = [...US_STATE_OPTIONS];

/**
 * "Buy at most N gallons per stop in this state" — the expensive states,
 * where the truck buys just enough to get out. Each limit is a chip; the row
 * under them adds one, and a state already limited is not offered again
 * (remove its chip to change it). The backend still buys more when the truck
 * could not reach its next stop otherwise, and says so in the warnings.
 */
function StateLimitsField({
  value,
  onChange,
  disabled,
}: {
  value: Record<string, number>;
  onChange: (limits: Record<string, number>) => void;
  disabled?: boolean;
}) {
  const [state, setState] = useState("");
  const [gallons, setGallons] = useState("");
  const limits = Object.entries(value).sort(([a], [b]) => a.localeCompare(b));
  // The backend refuses a zero limit ("must be more than 0 gallons").
  const parsedGallons = parseFuelNumber(gallons, { allowZero: false });
  const canAdd = !disabled && Boolean(state) && parsedGallons != null;

  const add = () => {
    if (!canAdd || parsedGallons == null) return;
    onChange({ ...value, [state]: parsedGallons });
    setState("");
    setGallons("");
  };
  const remove = (code: string) =>
    onChange(Object.fromEntries(Object.entries(value).filter(([key]) => key !== code)));

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs leading-4.5 font-medium text-label-secondary">
        Max gallons per stop in a state
      </span>
      {limits.length ? (
        <div className="flex flex-wrap gap-1">
          {limits.map(([code, max]) => (
            <span
              key={code}
              className="inline-flex h-7 items-center rounded-md border border-line bg-surface pl-2 text-xs font-medium text-label"
            >
              {code} · {max} gal
              <button
                type="button"
                aria-label={`Remove the ${code} limit`}
                onClick={() => remove(code)}
                disabled={disabled}
                className="flex size-7 items-center justify-center text-label-tertiary hover:text-label disabled:pointer-events-none disabled:opacity-50"
              >
                <IconXClose className="size-3.5" aria-hidden />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <FloatingSelect label="State" value={state} onValueChange={setState} disabled={disabled}>
            {US_STATE_OPTIONS.filter((option) => !Object.hasOwn(value, option.value)).map(
              (option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ),
            )}
          </FloatingSelect>
        </div>
        <div className="group relative w-24 shrink-0">
          <FloatingLabel standalone floated={gallons !== ""}>
            Max gal
          </FloatingLabel>
          <Input
            inputMode="decimal"
            aria-label="Max gallons"
            value={gallons}
            disabled={disabled}
            onChange={(e) => setGallons(e.target.value)}
            // A filled row is added on leaving the box too: the next click
            // may be Save, and a limit on screen that never went out is a
            // rule the plan silently ignores.
            onBlur={add}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            className={floatingFieldInputClassName}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          aria-label="Add the state limit"
          disabled={!canAdd}
          onClick={add}
          className="size-12.5 shrink-0 rounded-xl border-line"
        >
          <IconPlus className="size-5" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

/** A typed size is a positive number of gallons; zero would buy nothing. */
const isGallonStep = (text: string) =>
  typeof parseFuelNumber(text, { allowZero: false }) === "number";

/**
 * The purchase sizes as chips: type a number, Enter makes it a chip with its
 * own ×, and the box takes two at most. Only digits and a decimal point get
 * typed at all — the box is for gallons, nothing else. A change goes out at
 * once (a chip is already a committed value, unlike a half-typed box), sorted
 * so 100, 50 and 50, 100 are the same request.
 */
function PurchaseStepsField({
  value,
  onChange,
  disabled,
}: {
  value: number[];
  onChange: (steps: number[]) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs leading-4.5 font-medium text-label-secondary">
        Purchase steps, gal
      </span>
      <ChipsInput
        tags={value.map((step) => ({ id: String(step), text: String(step) }))}
        onChange={(tags) =>
          onChange([...new Set(tags.map((tag) => Number(tag.text)))].sort((a, b) => a - b))
        }
        placeholder="Type gallons, press Enter"
        placeholderWhenFull="Two sizes at most"
        maxTags={MAX_PURCHASE_STEPS}
        validateTag={isGallonStep}
        inputProps={{
          inputMode: "decimal",
          "aria-label": "Purchase steps, gal",
          // Refuse any keystroke that would not leave a plain decimal
          // ("12", "12.5") — letters, signs, a second point.
          onBeforeInput: (e: InputEvent<HTMLInputElement>) => {
            if (!e.data) return;
            const el = e.currentTarget;
            const next =
              el.value.slice(0, el.selectionStart ?? el.value.length) +
              e.data +
              el.value.slice(el.selectionEnd ?? el.value.length);
            if (!/^\d*\.?\d*$/.test(next)) e.preventDefault();
          },
        }}
        // A size typed but not yet Entered still counts once the box is left.
        addOnBlur
        disabled={disabled}
        className="min-h-12.5 rounded-xl border-line bg-surface px-2 shadow-none"
      />
      <span className="px-1 text-xs leading-4.5 text-label-tertiary">
        {value.length
          ? "More than the largest size fills the tank"
          : `Empty uses ${DEFAULT_PURCHASE_STEPS.join(", ")} gal`}
      </span>
    </div>
  );
}

/** One line for the folded Additional settings: the rules in effect, so a closed fold hides nothing. */
function buyingRulesSummary(fuel: RouteFuelInputs): string {
  const limits = Object.keys(fuel.stateMaxGallons).length;
  return [
    fuel.anyAmount
      ? "Any amount"
      : `Steps of ${(fuel.purchaseSteps.length ? fuel.purchaseSteps : DEFAULT_PURCHASE_STEPS).join(", ")} gal`,
    limits ? `${limits} state ${limits === 1 ? "limit" : "limits"}` : null,
    fuel.fillBeforeStates.length ? `Fill before ${fuel.fillBeforeStates.join(", ")}` : null,
    fuel.skipNoStationAreas ? null : "Buys in no-stop areas",
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * The buying rules behind a plain title row — not a bordered box, which on
 * this card of float-label boxes reads as one more field. Closed by default:
 * most plans run on the backend's defaults, and the summary line says what is
 * in effect. Folding only hides the rules; they are still sent.
 */
function BuyingRulesSection({ summary, children }: { summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col gap-3">
      <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-3 text-left">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm leading-5 font-medium text-label">Additional settings</span>
          <span className="truncate text-xs leading-4.5 font-medium text-label-secondary">
            {summary}
          </span>
        </span>
        {/* Points right while folded, down once open. */}
        <IconChevronDown
          aria-hidden
          className={cn(
            "size-5 shrink-0 text-label-secondary transition-transform",
            !open && "-rotate-90",
          )}
        />
      </CollapsibleTrigger>
      {/* Kept mounted while folded: unmounting would drop a chip picked in
          the last 700 ms (its debounced commit never fires) and a half-typed
          state limit. */}
      <CollapsibleContent forceMount className="flex flex-col gap-3 data-[state=closed]:hidden">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

type PurchaseMode = "steps" | "any";

const PURCHASE_MODE_OPTIONS: { value: PurchaseMode; label: string }[] = [
  { value: "steps", label: "In steps" },
  { value: "any", label: "Any amount" },
];

const PLAN_FROM_OPTIONS: { value: FuelPlanFrom; label: string }[] = [
  { value: FUEL_PLAN_FROM.current_location, label: "Truck's location" },
  { value: FUEL_PLAN_FROM.first_stop, label: "First stop" },
];

const LEVEL_UNITS = [
  { value: "pct", label: "%" },
  { value: "gal", label: "#" },
] as const;

export interface RoutingFilterPanelProps {
  trips: LoadTrip[];
  tripUuid: string;
  onTripChange: (tripUuid: string) => void;
  providers: RouteProviderRead[];
  /** The user's pick, else what the preview resolved (saved / company default). */
  provider: string;
  onProviderChange: (provider: string) => void;
  avoidTolls: boolean;
  onAvoidTollsChange: (avoidTolls: boolean) => void;
  fuel: RouteFuelInputs;
  onFuelChange: (patch: Partial<RouteFuelInputs>) => void;
  /** Where the pre-filled MPG / Current Level came from, under each box. */
  mpgHint?: string | null;
  levelHint?: string | null;
  /** A save is in flight — nothing that would change what is being saved. */
  disabled?: boolean;
}

/**
 * The Routing page's right panel (Figma 5277:92520): what the route options
 * are asked for. Every control here re-fetches every option, which is why they
 * sit apart from the Route N tabs rather than inside them.
 */
export function RoutingFilterPanel({
  trips,
  tripUuid,
  onTripChange,
  providers,
  provider,
  onProviderChange,
  avoidTolls,
  onAvoidTollsChange,
  fuel,
  onFuelChange,
  mpgHint,
  levelHint,
  disabled,
}: RoutingFilterPanelProps) {
  /* `pb-20`: the AI chat's floating button (`fixed bottom-6 right-6 size-12`)
     sits over this panel's bottom corner; the extra room lets the last
     control scroll up clear of it. */
  return (
    <aside className="flex w-100 shrink-0 flex-col gap-3 overflow-y-auto bg-surface p-2.5 pb-20">
      <h2 className="text-lg leading-6 font-semibold text-label">Filter</h2>
      <DashedRule />

      <div className="flex flex-col gap-2">
        <FloatingSelect
          label="Select trip"
          value={tripUuid}
          onValueChange={onTripChange}
          disabled={disabled}
        >
          {trips.map((trip) => (
            <SelectItem key={trip.uuid} value={trip.uuid}>
              {dash(trip.internal_id)}
            </SelectItem>
          ))}
        </FloatingSelect>

        <FloatingSelect
          label="Mileage provider"
          value={provider}
          onValueChange={onProviderChange}
          disabled={disabled}
        >
          {providers.map((p) => (
            <SelectItem key={p.name} value={p.name} disabled={!p.configured}>
              {p.label}
              {p.configured ? "" : " (not configured)"}
            </SelectItem>
          ))}
        </FloatingSelect>

        {/* Routes AROUND toll roads — a different question from the Tolls
            figure in the Calculator, which only prices whatever route came
            back. Saved with the route, so the deadhead recompute uses the
            same rule. */}
        <SwitchCard
          icon={<IconCurrencyDollarCircle className="size-6 shrink-0 text-accent-blue" />}
          title="Avoid tolls"
          hint="Toll-free roads only. Usually longer — compare it against what the tolls cost."
          checked={avoidTolls}
          onCheckedChange={onAvoidTollsChange}
          disabled={disabled}
        />

        {/* Off by default: a plan costs a corridor search PER option. On, it
            re-prices every alternative, so comparing them includes what the
            fuel actually costs. */}
        <SwitchCard
          icon={<IconFuel className="size-6 shrink-0 text-accent-orange" />}
          title="Fuel plan"
          hint="Prices stations on every option — a shorter route can lose to a cheaper one. Slower."
          checked={fuel.includeFuelPlan}
          onCheckedChange={(includeFuelPlan) => onFuelChange({ includeFuelPlan })}
          disabled={disabled}
        >
          <DashedRule />
          {/* Where the plan starts. From the truck it also covers the drive
              to pickup (and only what is left of a running trip); from the
              first stop it is the whole route — a quote, or planning ahead. */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs leading-4.5 font-medium text-label-secondary">Plan from</span>
            <SegmentedControl
              value={fuel.planFrom}
              onValueChange={(planFrom) => {
                if (!disabled) onFuelChange({ planFrom });
              }}
              options={PLAN_FROM_OPTIONS}
              ariaLabel="Plan fuel from"
              className="w-full"
            />
          </div>
          <div className="flex flex-col gap-2">
            <FuelNetworksField
              value={fuel.networks}
              onCommit={(networks) => onFuelChange({ networks })}
              disabled={disabled}
            />
            <CommittedNumberField
              label="Efficiency MPG"
              value={fuel.mpgOverride}
              onCommit={(mpgOverride) => onFuelChange({ mpgOverride })}
              hint={mpgHint}
              disabled={disabled}
            />
          </div>
          <DashedRule />
          {/* Remounted per unit: 40 % and 40 gallons are different tanks, so
              a switch clears the box rather than re-reading the number. */}
          <CommittedNumberField
            key={fuel.currentLevel.unit}
            label="Current Level"
            value={fuel.currentLevel.value}
            onCommit={(value) => onFuelChange({ currentLevel: { ...fuel.currentLevel, value } })}
            max={fuel.currentLevel.unit === "pct" ? 100 : undefined}
            // An empty tank is a real reading in either unit.
            allowZero
            hint={levelHint}
            disabled={disabled}
            trailing={
              <PillTabs
                items={LEVEL_UNITS}
                value={fuel.currentLevel.unit}
                onChange={(unit) => onFuelChange({ currentLevel: { unit, value: null } })}
                ariaLabel="Current level unit"
                className="gap-2 rounded-lg bg-surface"
                itemClassName="h-6 w-8 rounded-[7px] px-0"
              />
            }
          />
          <DashedRule />
          <CommittedNumberField
            label="Safety Percentage"
            value={fuel.safetyPct}
            onCommit={(safetyPct) => onFuelChange({ safetyPct })}
            // The backend refuses a safety level above half the tank.
            max={50}
            allowZero
            disabled={disabled}
          />
          <DashedRule />
          <BuyingRulesSection summary={buyingRulesSummary(fuel)}>
            {/* "Any amount" is its own choice, not an empty chip list —
                empty boxes on this card mean "the default". Switching back
                to steps finds the chips as they were. */}
            <SegmentedControl
              value={fuel.anyAmount ? "any" : "steps"}
              onValueChange={(mode) => {
                if (!disabled) onFuelChange({ anyAmount: mode === "any" });
              }}
              options={PURCHASE_MODE_OPTIONS}
              ariaLabel="How much each stop buys"
              className="w-full"
            />
            {fuel.anyAmount ? null : (
              <PurchaseStepsField
                value={fuel.purchaseSteps}
                onChange={(purchaseSteps) => onFuelChange({ purchaseSteps })}
                disabled={disabled}
              />
            )}
            <StateLimitsField
              value={fuel.stateMaxGallons}
              onChange={(stateMaxGallons) => onFuelChange({ stateMaxGallons })}
              disabled={disabled}
            />
            <CommittedMultiSelect
              label="Fill up before entering"
              options={STATE_OPTIONS}
              value={fuel.fillBeforeStates}
              onCommit={(fillBeforeStates) => onFuelChange({ fillBeforeStates })}
              emptyText="No states found."
              // Near the bottom of the panel: a list opening downward runs
              // past the end and drags the panel along with it.
              dropdownSide="top"
              disabled={disabled}
            />
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm leading-5 font-medium text-label">
                  Skip areas with no truck stops
                </span>
                <span className="text-xs leading-4.5 font-medium text-label-secondary">
                  ME, VT, Michigan&apos;s Upper Peninsula, northern Wisconsin — enters them full.
                </span>
              </div>
              <Switch
                checked={fuel.skipNoStationAreas}
                onCheckedChange={(skipNoStationAreas) => onFuelChange({ skipNoStationAreas })}
                aria-label="Skip areas with no truck stops"
                disabled={disabled}
              />
            </div>
          </BuyingRulesSection>
        </SwitchCard>
      </div>
    </aside>
  );
}
