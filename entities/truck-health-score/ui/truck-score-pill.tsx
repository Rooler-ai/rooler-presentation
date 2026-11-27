"use client";

import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  ScoreBreakdown,
  ScoreCardTabs,
  ScorePill,
  ScorePillSkeleton,
  ScoreUnavailable,
} from "@/shared/ui/score-breakdown";

import {
  useTruckHealthScoreView,
  useUnitScoreView,
  type TruckScoreState,
} from "../hooks/use-truck-scores";

/** One score's part of the card, by its state. */
function ScorePart({ title, state }: { title: string; state: TruckScoreState }) {
  switch (state.status) {
    case "hidden":
      return null;
    case "loading":
      return <Skeleton className="h-24 w-full" aria-label={`Loading the ${title.toLowerCase()}`} />;
    case "error":
      return <ScoreUnavailable title={title} text="Couldn’t load this score." />;
    case "ready":
      return <ScoreBreakdown view={state.view} />;
  }
}

const scoreOf = (state: TruckScoreState) => (state.status === "ready" ? state.view.score : null);

/**
 * The truck header's score, the driver page's pattern: the shared pill with
 * truck health (`truck:read` + `truck_score:read`) and, while the
 * `unit-score` feature is on (with `driver_score:read` + `inspection:read`),
 * the unit score after a rule ("Unit 81"). In the hover card the two are tabs
 * ("Health 92" | "Unit 81"), the unit score marked Beta. Without truck health the
 * unit score carries the pill alone; with neither, nothing.
 */
export function TruckScorePill({ truckUuid }: { truckUuid: string }) {
  const health = useTruckHealthScoreView(truckUuid);
  const unit = useUnitScoreView(truckUuid);

  if (health.status === "hidden" && unit.status === "hidden") return null;
  if (health.status === "loading") return <ScorePillSkeleton />;

  const healthShown = health.status !== "hidden";
  const main = healthShown
    ? { title: "Truck health", score: scoreOf(health) }
    : { title: "Unit score", score: scoreOf(unit) };
  const rating =
    healthShown && health.status === "ready"
      ? health.view.rating
      : !healthShown && unit.status === "ready"
        ? unit.view.rating
        : null;

  return (
    <ScorePill
      title={main.title}
      score={main.score}
      rating={rating}
      pendingLabel={healthShown ? "Health --" : "Unit --"}
      secondary={
        healthShown && unit.status !== "hidden"
          ? { label: "Unit", title: "Unit score (beta)", score: scoreOf(unit) }
          : null
      }
    >
      <ScoreCardTabs
        tabs={[
          ...(healthShown
            ? [
                {
                  key: "health",
                  label: "Health",
                  score: scoreOf(health),
                  content: <ScorePart title="Truck health" state={health} />,
                },
              ]
            : []),
          ...(unit.status !== "hidden"
            ? [
                {
                  key: "unit",
                  label: "Unit",
                  score: scoreOf(unit),
                  content: <ScorePart title="Unit score" state={unit} />,
                },
              ]
            : []),
        ]}
      />
    </ScorePill>
  );
}
