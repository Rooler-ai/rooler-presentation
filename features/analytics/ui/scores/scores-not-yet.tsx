import { Card, CardContent } from "@/shared/ui/components/card";

/** The one sentence every empty score widget says before the first nightly run. */
export const SCORES_NOT_YET_TEXT =
  "Scores are worked out every night (between 10:05 and 10:40 UTC). Nothing has been recorded yet, so this fills in after the first nightly run.";

/** "No scores yet" — the state before the nightly jobs have run, said plainly rather than as an empty chart. */
export function ScoresNotYetCard({ title = "No scores yet" }: { title?: string }) {
  return (
    <Card className="rounded-xl">
      <CardContent className="flex flex-col gap-1">
        <span className="text-sm font-medium text-label">{title}</span>
        <p className="text-sm text-label-secondary">{SCORES_NOT_YET_TEXT}</p>
      </CardContent>
    </Card>
  );
}
