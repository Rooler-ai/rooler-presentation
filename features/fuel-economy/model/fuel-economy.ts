import type {
  FuelTransactionRead,
  MpgFigure,
  TruckMpgGapSummary,
  TruckMpgItem,
  TruckMpgLastFill,
  TruckMpgLoad,
  TruckMpgSummary,
  TrucksMpgListTrucksMpgMpgSource,
} from "@/shared/api/generated/models";
import { toIsoDate } from "@/shared/lib/format";

/** One row of the board: a truck with its MPG for the period. */
export type FuelEconomyRow = TruckMpgItem;

/**
 * Without a company norm, MPG under this reads red. The backend only returns
 * values between 2 and 15 (anything else it treats as bad data), so the line
 * has to sit inside that.
 */
export const LOW_MPG_THRESHOLD = 5;

/** With a company norm (`norm_mpg`), MPG this far under it reads red, in percent. */
export const NORM_SHORTFALL_PCT = 10;

/**
 * The line a truck's MPG is held to: its company's own norm less the allowed
 * shortfall, else the fixed threshold (a pooled truck, or no norm set).
 */
export const lowMpgLine = (norm?: number | null): number =>
  typeof norm === "number" && norm > 0 ? norm * (1 - NORM_SHORTFALL_PCT / 100) : LOW_MPG_THRESHOLD;

export const isLowMpg = (mpg: number | null | undefined, norm?: number | null): boolean =>
  typeof mpg === "number" && mpg < lowMpgLine(norm);

/** Why a figure is red, for its tooltip. */
export const lowMpgReason = (norm?: number | null): string =>
  typeof norm === "number" && norm > 0
    ? `More than ${NORM_SHORTFALL_PCT}% under the company norm of ${norm.toFixed(1)} MPG`
    : `Under ${LOW_MPG_THRESHOLD} MPG`;

/**
 * The fuel-card MPG sitting this far under the ELD's (`mpg_gap_pct`, in
 * percent) reads red, and is what the "Gap" filter asks the server for: fuel
 * was bought that this truck did not burn.
 */
export const MPG_GAP_THRESHOLD_PCT = 15;

export const isOverGap = (gapPct: number | null | undefined): boolean =>
  typeof gapPct === "number" && gapPct >= MPG_GAP_THRESHOLD_PCT;

/** "18.4%" — the gap as the backend rounds it; a negative one keeps its sign. */
export const formatGapPct = (gapPct: number | null | undefined): string | null =>
  typeof gapPct === "number" && Number.isFinite(gapPct) ? `${gapPct.toFixed(1)}%` : null;

/**
 * "6.4" — one decimal, as an ELD shows it; `null` when there is no figure.
 * Halves round up (6.85 → "6.9"): `toFixed` alone gives "6.8" for it, since the
 * nearest float sits just under.
 */
export const formatMpg = (mpg: number | null | undefined): string | null =>
  typeof mpg === "number" && Number.isFinite(mpg) ? (Math.round(mpg * 10) / 10).toFixed(1) : null;

/** The tank at or under this many percent reads red, and is what "Low fuel" asks the server for. */
export const LOW_FUEL_PCT = 25;
/** The same for the DEF tank — an empty one puts the engine into reduced power. */
export const LOW_DEF_PCT = 15;
/** A range at or under this many miles reads red. */
export const SHORT_RANGE_MILES = 150;
/** A level reading older than this is shown with its age: it no longer says "now". */
export const STALE_READING_HOURS = 24;

const atOrUnder = (value: number | null | undefined, line: number): boolean =>
  typeof value === "number" && value <= line;

export const isLowFuel = (pct: number | null | undefined): boolean => atOrUnder(pct, LOW_FUEL_PCT);
export const isLowDef = (pct: number | null | undefined): boolean => atOrUnder(pct, LOW_DEF_PCT);
export const isShortRange = (miles: number | null | undefined): boolean =>
  atOrUnder(miles, SHORT_RANGE_MILES);

/** "56%" — a tank level, whole percent. */
export const formatLevel = (pct: number | null | undefined): string | null =>
  typeof pct === "number" && Number.isFinite(pct) ? `${Math.round(pct)}%` : null;

export const isStaleReading = (
  measuredAt: string | null | undefined,
  now: Date = new Date(),
): boolean => {
  if (!measuredAt) return false;
  const at = new Date(measuredAt).getTime();
  return Number.isFinite(at) && now.getTime() - at > STALE_READING_HOURS * 3_600_000;
};

/** Which MPG the range was worked out from (`range_basis`), in words. */
export const RANGE_BASIS_LABEL: Record<string, string> = {
  truck_mpg: "at this truck’s MPG",
  company_norm: "at the company norm",
  default: "at 6.5 MPG, the default",
};

/** Where a truck's MPG came from (`mpg_source`, and the board's filter). */
export const MPG_SOURCES = ["eld", "fuel_cards", "manual", "none"] as const;
/** The generated param type also allows `null` ("no filter"); a source is one of the four. */
export type MpgSource = NonNullable<TrucksMpgListTrucksMpgMpgSource>;

export const MPG_SOURCE_LABEL: Record<MpgSource, string> = {
  eld: "ELD",
  fuel_cards: "Fuel cards",
  manual: "Set by hand",
  none: "No MPG",
};

export const mpgSourceLabel = (source: string | null | undefined): string | null =>
  source && source in MPG_SOURCE_LABEL ? MPG_SOURCE_LABEL[source as MpgSource] : null;

/** The rolling window the figures cover. */
export const FUEL_ECONOMY_PERIODS = ["7d", "30d", "90d"] as const;
export type FuelEconomyPeriod = (typeof FUEL_ECONOMY_PERIODS)[number];
export const DEFAULT_PERIOD: FuelEconomyPeriod = "30d";

export const PERIOD_LABEL: Record<FuelEconomyPeriod, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
};

const PERIOD_DAYS: Record<FuelEconomyPeriod, number> = { "7d": 7, "30d": 30, "90d": 90 };

/**
 * The period as the two dates the endpoint takes: it ends today and starts
 * that many days before — the backend's own reading of "the last 30 days".
 * Computed per request, so a board left open overnight keeps ending "today".
 */
export const periodRange = (
  period: FuelEconomyPeriod,
  today: Date = new Date(),
): { date_from: string; date_to: string } => {
  const from = new Date(today);
  from.setDate(today.getDate() - PERIOD_DAYS[period]);
  return { date_from: toIsoDate(from), date_to: toIsoDate(today) };
};

const wholeNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/**
 * "≈ 42 gal unaccounted" — the fuel a positive gap stands for. A negative
 * figure (the cards say better than the engine) is not missing fuel: no line.
 */
export const unaccountedLabel = (gallons: number | null | undefined): string | null =>
  typeof gallons === "number" && gallons >= 0.5
    ? `≈ ${wholeNumber.format(gallons)} gal unaccounted`
    : null;

/**
 * The gap as fuel: over the miles the fills cover, how much the engine needed
 * at the ELD's own MPG and how much was bought on the cards. Null unless the
 * truck has both figures (the backend's `mpg_gap_pct` says so).
 */
export type GapBreakdown = {
  gapPct: number;
  miles: number;
  neededGallons: number;
  boughtGallons: number;
  /** Bought beyond what the engine needed; negative when the cards say better. */
  unaccountedGallons: number;
};

export const gapBreakdown = (row: FuelEconomyRow): GapBreakdown | null => {
  const eldMpg = row.eld?.mpg;
  const miles = row.fuel_cards_mpg?.miles;
  const bought = row.fuel_cards_mpg?.gallons;
  if (
    typeof row.mpg_gap_pct !== "number" ||
    typeof eldMpg !== "number" ||
    eldMpg <= 0 ||
    typeof miles !== "number" ||
    typeof bought !== "number"
  ) {
    return null;
  }
  return {
    gapPct: row.mpg_gap_pct,
    miles,
    neededGallons: miles / eldMpg,
    boughtGallons: bought,
    unaccountedGallons: row.unaccounted_gallons ?? bought - miles / eldMpg,
  };
};

/**
 * What the comparison means, in one sentence a dispatcher can act on:
 * fuel missing (bought, not burned), fuel short (burned more than the cards
 * show — some fills were paid another way), or the two agree.
 */
export type GapVerdict = { kind: "missing" | "short" | "match"; headline: string; advice: string };

export const gapVerdict = (gap: GapBreakdown): GapVerdict => {
  const gallons = wholeNumber.format(Math.abs(gap.unaccountedGallons));
  if (gap.unaccountedGallons >= 0.5) {
    return {
      kind: "missing",
      headline: `${gallons} gal were bought that this truck did not burn`,
      advice: isOverGap(gap.gapPct)
        ? "Worth checking: another vehicle filling on this truck’s card, fuel taken from the tank, or a wrong odometer typed at the pump."
        : `A difference under ${MPG_GAP_THRESHOLD_PCT}% is normal — pump and odometer rounding explain it.`,
    };
  }
  if (gap.unaccountedGallons <= -0.5) {
    return {
      kind: "short",
      headline: `The truck burned ${gallons} gal more than its cards show`,
      advice:
        "Some fuel was likely paid another way (cash, another card), or an odometer typed at the pump is off.",
    };
  }
  return {
    kind: "match",
    headline: "The fuel bought matches what the engine burned",
    advice: "Nothing to check.",
  };
};

/** "~833 mi" — the range is an estimate, and reads as one. */
export const formatRange = (miles: number | null | undefined): string | null =>
  typeof miles === "number" && Number.isFinite(miles) ? `~${wholeNumber.format(miles)} mi` : null;

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

/** "Amarillo, TX" / "Seed Travel Center, Amarillo, TX" for a fill. */
export const fillPlace = (
  fill: { station_name?: string | null; city?: string | null; state?: string | null },
  withStation = true,
): string | null =>
  [withStation ? fill.station_name : null, place(fill)].filter(Boolean).join(", ") || null;

/** "276 gal at $3.90" — what a fill bought. */
export const fillAmount = (
  fill: Pick<TruckMpgLastFill, "gallons" | "price_per_gallon">,
): string | null => {
  if (typeof fill.gallons !== "number") return null;
  const gallons = `${wholeNumber.format(fill.gallons)} gal`;
  return typeof fill.price_per_gallon === "number"
    ? `${gallons} at ${money.format(fill.price_per_gallon)}`
    : gallons;
};

export const formatMoney = (amount: number | null | undefined): string | null =>
  typeof amount === "number" && Number.isFinite(amount) ? money.format(amount) : null;

/** One fill behind the fuel-card figure, as the drawer lists it. */
export type FillLine = {
  uuid: string;
  at: string | null;
  place: string | null;
  gallons: number | null;
  pricePerGallon: number | null;
  amount: number | null;
  odometer: number | null;
};

const decimal = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** Fuel transactions (decimal strings on the wire) as fill lines, newest first. */
export const toFillLines = (transactions: readonly FuelTransactionRead[]): FillLine[] =>
  transactions
    .map((tx) => ({
      uuid: tx.uuid,
      at: tx.transaction_at ?? null,
      place: fillPlace(tx),
      gallons: decimal(tx.quantity),
      pricePerGallon: decimal(tx.unit_price),
      amount: decimal(tx.net_amount),
      odometer: tx.odometer ?? null,
    }))
    .sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));

/** What the cards over the table say, from the fleet-wide counts of one request. */
export type FleetSummary = {
  trucks: number;
  fleetAvgMpg: number | null;
  lowFuel: number;
  withLevel: number;
  lowDef: number;
  overGap: number;
  compared: number;
  unaccountedGallons: number;
  withoutTank: number;
};

export const toFleetSummary = (
  summary: TruckMpgSummary | null | undefined,
  gap: TruckMpgGapSummary | null | undefined,
): FleetSummary | null =>
  summary
    ? {
        trucks: summary.trucks,
        fleetAvgMpg: summary.fleet_avg_mpg ?? null,
        lowFuel: summary.trucks_low_fuel,
        withLevel: summary.trucks_with_level,
        lowDef: summary.trucks_low_def,
        overGap: gap?.trucks_over ?? 0,
        compared: gap?.trucks_compared ?? 0,
        unaccountedGallons: gap?.unaccounted_gallons ?? 0,
        withoutTank: summary.trucks_without_tank,
      }
    : null;

/** "8,511" — a whole number with separators (miles, gallons). */
export const formatWhole = (value: number): string => wholeNumber.format(value);

/**
 * The MPG against the company's norm, in words: "4% under the norm of 6.5",
 * "On the norm of 6.5", "8% over the norm of 6.5". Null without either figure.
 */
export const normComparison = (
  mpg: number | null | undefined,
  norm: number | null | undefined,
): string | null => {
  if (typeof mpg !== "number" || typeof norm !== "number" || norm <= 0) return null;
  const pct = Math.round(((mpg - norm) / norm) * 100);
  const of = `the norm of ${norm.toFixed(1)}`;
  if (pct === 0) return `On ${of}`;
  return `${Math.abs(pct)}% ${pct < 0 ? "under" : "over"} ${of}`;
};

/** "1,240 mi · 182 gal · 4 fills" — what one source's figure was worked out from. */
export const figureDetail = (figure: MpgFigure | null | undefined): string | null => {
  if (!figure) return null;
  const parts = [
    typeof figure.miles === "number" ? `${wholeNumber.format(figure.miles)} mi` : null,
    typeof figure.gallons === "number" ? `${wholeNumber.format(figure.gallons)} gal` : null,
    // Zero fills is "no data", not a fact worth a line.
    typeof figure.fills === "number" && figure.fills > 0
      ? `${figure.fills} ${figure.fills === 1 ? "fill" : "fills"}`
      : null,
  ].filter((part): part is string => part !== null);
  return parts.length ? parts.join(" · ") : null;
};

const place = (value: { city?: string | null; state?: string | null } | null | undefined) =>
  [value?.city, value?.state].filter(Boolean).join(", ") || null;

/** "Dallas, TX → Atlanta, GA"; one end alone when the other is unknown. */
export const loadRoute = (load: TruckMpgLoad | null | undefined): string | null => {
  const origin = place(load?.origin);
  const destination = place(load?.destination);
  if (origin && destination) return `${origin} → ${destination}`;
  return origin ?? destination;
};

/** The load's name on the board: the broker's reference, else our own number. */
export const loadLabel = (load: TruckMpgLoad | null | undefined): string | null =>
  load?.load_number?.trim() || load?.internal_id?.trim() || null;

/** "2022 Freightliner Cascadia" from whatever of the three the truck has. */
export const truckDescription = (
  row: Pick<FuelEconomyRow, "year" | "make" | "model">,
): string | null => [row.year, row.make, row.model].filter(Boolean).join(" ") || null;
