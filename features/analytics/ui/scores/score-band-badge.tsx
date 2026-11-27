import type { ScoreBands } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";

import { toScoreBand } from "../../lib/scores";
import type { ScoreBand } from "../../model/scores";

const BAND_LABEL: Record<ScoreBand, string> = {
  green: "Good",
  amber: "Fair",
  red: "Poor",
};

const BAND_RANGE: Record<ScoreBand, string> = {
  green: "85 and up",
  amber: "70 to 84",
  red: "below 70",
};

const BAND_DOT: Record<ScoreBand, string> = {
  green: "bg-accent-green",
  amber: "bg-accent-orange",
  red: "bg-accent-red",
};

/** The backend's `band` as a dot + word; nothing for a null band (a null score has none). */
export function ScoreBandBadge({ band }: { band: string | null | undefined }) {
  const value = toScoreBand(band);
  if (!value) return <span className="text-label-tertiary">--</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-label">
      <span aria-hidden className={cn("size-2 rounded-full", BAND_DOT[value])} />
      {BAND_LABEL[value]}
    </span>
  );
}

/**
 * How many are in each band, as a split bar with the counts under it. The
 * backend sends `bands: null` under 5 scored, so the caller shows its "not
 * enough" line instead.
 */
export function ScoreBandsBar({ bands }: { bands: ScoreBands }) {
  const total = bands.green + bands.amber + bands.red;
  const order: ScoreBand[] = ["green", "amber", "red"];
  return (
    <div className="flex flex-col gap-2">
      {total > 0 ? (
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-tertiary">
          {order.map((band) =>
            bands[band] > 0 ? (
              <span
                key={band}
                className={BAND_DOT[band]}
                style={{ width: `${(bands[band] / total) * 100}%` }}
              />
            ) : null,
          )}
        </div>
      ) : null}
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-label-secondary">
        {order.map((band) => (
          <li key={band} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn("size-2 rounded-full", BAND_DOT[band])} />
            <span className="font-medium text-label tabular-nums">{bands[band]}</span>
            {BAND_LABEL[band]} ({BAND_RANGE[band]})
          </li>
        ))}
      </ul>
    </div>
  );
}
