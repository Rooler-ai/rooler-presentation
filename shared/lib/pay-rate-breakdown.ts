/**
 * How a driver's trip pay was reached, as a readable line.
 *
 * The backend deliberately sends only the method, the inputs and the output —
 * no per-leg products, no blended rate, no rendered sentence — because those are
 * `cpm_rates × miles` and `driver_pay / total_miles`. Composing them is the
 * client's job, and both the load-details earnings panel and the AP settlement
 * trips table need the same arithmetic, so it lives here rather than in either
 * feature (they are FSD siblings and cannot import from each other).
 */

/** Per-leg dollars-per-mile. A leg missing here earns nothing — it does NOT fall back to `rate_value`. */
export interface CpmRates {
  loaded?: number | null;
  deadhead?: number | null;
}

export interface PayRateBreakdownInput {
  /** `"cpm"`, `"percentage"`, or null when no contract priced the trip. */
  rateType?: string | null;
  /**
   * Flat rate — CPM in **cents**, or the percent. Mutually exclusive with
   * `cpmRates`, which is in dollars. Yes, the two disagree; see {@link perMile}.
   */
  rateValue?: string | number | null;
  /** Per-leg dollars per mile. Mutually exclusive with `rateValue`. */
  cpmRates?: CpmRates | null;
  loadedMiles?: string | number | null;
  emptyMiles?: string | number | null;
  totalMiles?: string | number | null;
  /** The load's gross — the basis a percentage contract pays on. */
  grossRate?: string | number | null;
}

const num = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const miles = (value: number): string =>
  value.toLocaleString("en-US", { maximumFractionDigits: 0 });

/**
 * The two rate fields carry different units, per the API:
 *
 * * `cpm_rates` — **dollars** per mile (`0.88` = 88c)
 * * `rate_value` — CPM in **cents** (`55` = $0.55/mi), or a percent
 *
 * Confirmed by live payloads for `cpm_rates` (`{"loaded": 0.88}` over a
 * 1,770-mile leg only makes sense as dollars). `rate_value` follows the stated
 * contract — worth checking against a flat-cpm driver, since reading it wrong
 * is off by 100x in either direction.
 */
const dollarsPerMile = (dollars: number): string => `$${dollars.toFixed(2)}`;
const centsPerMile = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

const usd = (value: number): string =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD" });

/**
 * "$0.70 × 1,500 loaded + $0.65 × 200 deadhead" for a cpm contract, or
 * "85% of $2,400.00" for a percentage one. Null when nothing priced the trip,
 * or when the inputs are too incomplete to say anything true.
 */
export function formatPayRateBreakdown(input: PayRateBreakdownInput): string | null {
  const { rateType } = input;

  if (rateType === "percentage") {
    const pct = num(input.rateValue);
    if (pct === null) return null;
    const gross = num(input.grossRate);
    const label = `${pct.toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
    return gross === null ? label : `${label} of ${usd(gross)}`;
  }

  if (rateType !== "cpm") return null;

  const legs: string[] = [];
  const loadedRate = num(input.cpmRates?.loaded);
  const deadheadRate = num(input.cpmRates?.deadhead);
  const loaded = num(input.loadedMiles);
  const empty = num(input.emptyMiles);

  if (loadedRate !== null || deadheadRate !== null) {
    // Split contract: each leg priced separately. A leg with no rate is omitted
    // rather than shown as zero — the miles ran, they simply earned nothing.
    if (loadedRate !== null && loaded !== null) {
      legs.push(`${dollarsPerMile(loadedRate)} × ${miles(loaded)} loaded`);
    }
    if (deadheadRate !== null && empty !== null) {
      legs.push(`${dollarsPerMile(deadheadRate)} × ${miles(empty)} deadhead`);
    }
    return legs.length ? legs.join(" + ") : null;
  }

  // Flat cpm: one rate across every mile.
  const flat = num(input.rateValue);
  const total = num(input.totalMiles);
  if (flat === null || total === null) return null;
  return `${centsPerMile(flat)} × ${miles(total)} mi`;
}

/**
 * Half-up to the cent. Scaling by string exponent, after trimming float noise
 * off the product, keeps `1.005` at `1.01` where `Math.round(x * 100) / 100`
 * would drop it to `1.00`.
 */
const toCents = (value: number): number =>
  Number(`${Math.round(Number(`${Number(value.toFixed(6))}e2`))}e-2`);

/**
 * The pay the rate fields produce, rounded to the cent — the number
 * {@link formatPayRateBreakdown} describes. The server stores `driver_pay` as
 * sent and never derives it, so a client that edits only the rate has to send
 * this alongside it.
 *
 * Null when the inputs can't price the trip — including a leg that has a rate
 * but no miles: unlike a leg with no rate (which earns nothing), its pay is
 * unknown, not zero.
 */
export function computePayFromRate(input: PayRateBreakdownInput): number | null {
  if (input.rateType === "percentage") {
    const pct = num(input.rateValue);
    const gross = num(input.grossRate);
    return pct === null || gross === null ? null : toCents((gross * pct) / 100);
  }

  if (input.rateType !== "cpm") return null;

  const loadedRate = num(input.cpmRates?.loaded);
  const deadheadRate = num(input.cpmRates?.deadhead);

  if (loadedRate !== null || deadheadRate !== null) {
    const loaded = num(input.loadedMiles);
    const empty = num(input.emptyMiles);
    if ((loadedRate !== null && loaded === null) || (deadheadRate !== null && empty === null)) {
      return null;
    }
    return toCents((loadedRate ?? 0) * (loaded ?? 0) + (deadheadRate ?? 0) * (empty ?? 0));
  }

  const flat = num(input.rateValue);
  const total = num(input.totalMiles);
  return flat === null || total === null ? null : toCents((total * flat) / 100);
}
