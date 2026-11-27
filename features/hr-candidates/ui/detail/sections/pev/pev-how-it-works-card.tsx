import { cn } from "@/shared/lib/cn";
import { DetailSideCard } from "@/shared/ui";

/**
 * The PEV tab's rail card under Main info (Figma 5546:80447): "How this
 * works" (18/24 semibold) over four bullets on the verification's rules
 * (14/20 medium secondary, 8px apart). The frame's copy names the driver and
 * says "he"; the card uses the candidate's first name and "they".
 */
export function PevHowItWorksCard({
  firstName,
  className,
}: {
  firstName: string | null | undefined;
  className?: string;
}) {
  const name = firstName?.trim() || "The driver";
  const points = [
    `${name} can start driving before this is done, but it has to be finished within 30 days of their start date.`,
    "Previous employers have 30 days to answer. If one doesn’t, record your tries as a good-faith effort.",
    "Drug and alcohol history from FMCSA-regulated employers comes from the Clearinghouse full query. Ask employers directly only for jobs under other DOT agencies, like the FAA or FTA.",
    "Everything here goes in the driver investigation history file, kept while they work for you and 3 years after.",
  ];

  return (
    <DetailSideCard title="How this works" divider={false} className={cn("gap-2", className)}>
      <ul className="flex list-disc flex-col gap-2 ps-5.25 text-sm/5 font-medium text-label-secondary">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </DetailSideCard>
  );
}
