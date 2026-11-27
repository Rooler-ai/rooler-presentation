import type { ScoreMissing } from "../model/score-view";

/**
 * "Waiting on": the checks the hiring score still needs a reviewed score from
 * — the title (16/22 semibold) over a row per check, its name and its state
 * ("Ordered", "Blocked", or "Not started") in secondary (12/18 medium).
 * Nothing when nothing is missing.
 */
export function SafetyScoreMissing({ missing }: { missing: ScoreMissing[] }) {
  if (missing.length === 0) return null;

  return (
    <section className="flex flex-col gap-0.5">
      <h3 className="text-base/5.5 font-semibold text-label">Waiting on</h3>
      <ul className="flex flex-col gap-0.5 text-xs/4.5 font-medium">
        {missing.map((item) => (
          <li key={item.key} className="flex items-start justify-between gap-3">
            <span className="min-w-0 text-label">{item.label}</span>
            <span className="shrink-0 text-label-secondary">{item.status ?? "Not started"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
