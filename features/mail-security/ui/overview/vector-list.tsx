import type { MailSecurityStatsVector } from "@/shared/api/generated/models";

import { vectorTrend } from "../../lib/stats-series";

/**
 * The attack types of a week as small tiles, the commonest first: the number of
 * messages, large, over the type's name. A count, not a scale — nothing here
 * has a ceiling to fill. A type that was not there the week before is marked
 * "New"; its share now and then is in the tile's tooltip.
 */
export function VectorList({ vectors }: { vectors: readonly MailSecurityStatsVector[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2">
      {vectors.map((vector) => {
        const trend = vectorTrend(vector);
        const isNew = trend.before === 0 && trend.now > 0;
        return (
          <li
            key={vector.vector}
            title={`${trend.now}% of the flagged messages; ${trend.before}% the week before`}
            className="flex min-w-0 flex-col gap-1 rounded-xl bg-surface-secondary px-3 py-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-2xl/8 font-medium tabular-nums text-label">
                {vector.count.toLocaleString()}
                <span className="sr-only"> {vector.count === 1 ? "message" : "messages"}</span>
              </span>
              {isNew ? (
                <span className="rounded-full bg-accent-orange/10 px-2 text-xs leading-5 font-medium text-accent-orange">
                  New
                </span>
              ) : null}
            </div>
            <span className="text-sm leading-5 break-words text-label-secondary">
              {trend.label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
