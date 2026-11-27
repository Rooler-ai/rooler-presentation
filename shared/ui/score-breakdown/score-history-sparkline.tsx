import { formatScoreDate } from "./format";
import { scoreHistoryRange } from "./lib";
import type { ScoreBand, ScoreBreakdownHistoryPoint } from "./model";

const HEIGHT = 28;
/** A month's column and the gap to the next. */
const BAR = 5;
const GAP = 3;

/** A month's column in its band's colour; primary without a band. */
const BAND_FILL: Record<ScoreBand, string> = {
  green: "fill-accent-green",
  amber: "fill-accent-orange",
  red: "fill-accent-red",
};

const monthOf = (point: ScoreBreakdownHistoryPoint | undefined) =>
  formatScoreDate(point?.asOf.slice(0, 7));

/**
 * The score's last 12 months (`history[]`, oldest first), small enough to sit
 * beside the score in the breakdown's head: a column per month, 28px tall on
 * a fixed 0–100 scale — so a small wobble doesn't read as a cliff — in the
 * month's band colour, the latest month solid and the earlier ones quieter;
 * a month without a score is a stub on the baseline. Under it the months it
 * covers and the range ("86–93"). Before the first nightly run there is no
 * history: one quiet line says so. A reader gets the months as a list.
 */
export function ScoreHistorySparkline({
  points,
}: {
  points: readonly ScoreBreakdownHistoryPoint[];
}) {
  const range = scoreHistoryRange(points);

  if (range === null) {
    return (
      <p
        className="max-w-28 shrink-0 text-right text-xs/4 font-medium text-label-tertiary"
        title="The history builds up from the nightly runs."
      >
        No history yet
      </p>
    );
  }

  const width = points.length * BAR + (points.length - 1) * GAP;
  const first = monthOf(points[0]);
  const latest = monthOf(points[points.length - 1]);

  return (
    <section aria-label="Last 12 months" className="flex shrink-0 flex-col items-end gap-1">
      <svg
        viewBox={`0 0 ${width} ${HEIGHT}`}
        width={width}
        height={HEIGHT}
        className="text-line"
        aria-hidden="true"
      >
        {points.map((point, index) => {
          const x = index * (BAR + GAP);
          if (point.score === null) {
            return (
              <rect
                key={point.asOf}
                x={x}
                y={HEIGHT - 2}
                width={BAR}
                height={2}
                rx={1}
                fill="currentColor"
              />
            );
          }
          const height = Math.max(2, (Math.min(100, Math.max(0, point.score)) / 100) * HEIGHT);
          return (
            <rect
              key={point.asOf}
              x={x}
              y={HEIGHT - height}
              width={BAR}
              height={height}
              rx={1.5}
              className={point.band ? BAND_FILL[point.band] : "fill-primary"}
              opacity={index === points.length - 1 ? 1 : 0.4}
            />
          );
        })}
      </svg>
      <p className="text-xs/4 font-medium text-label-tertiary tabular-nums" aria-hidden="true">
        {first === latest ? first : `${first} – ${latest}`}
        {" · "}
        {range.min === range.max
          ? Math.round(range.min)
          : `${Math.round(range.min)}–${Math.round(range.max)}`}
      </p>
      <ul className="sr-only">
        {points.map((point) => (
          <li key={point.asOf}>
            {formatScoreDate(point.asOf.slice(0, 7))}:{" "}
            {point.score === null ? "no score" : Math.round(point.score)}
          </li>
        ))}
      </ul>
    </section>
  );
}
