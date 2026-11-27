"use client";

import { MatchCard } from "@/features/inspection";
import type { MatchCandidateRead } from "@/shared/api/generated/models";
import { DetailPageSection } from "@/shared/ui/detail";

import { driverFirstNameFromMatches } from "../model/driver-inspections-format";

export type NeedsAPersonSectionProps = {
  driverUuid: string;
  matches: readonly MatchCandidateRead[];
};

/**
 * "Was Carlos driving?" — the open "Needs a person" cards that offer this
 * driver (`open_matches`, already only `open` / `asked`). Each card carries its
 * own actions; this driver is the suggested one. Renders nothing without cards.
 */
export function NeedsAPersonSection({ driverUuid, matches }: NeedsAPersonSectionProps) {
  if (matches.length === 0) return null;

  const firstName = driverFirstNameFromMatches(matches, driverUuid);

  return (
    <DetailPageSection title={firstName ? `Was ${firstName} driving?` : "Needs a person"}>
      <p className="text-sm text-label-secondary">
        Rooler couldn&apos;t tell who was driving. Until a person links a driver,{" "}
        {matches.length === 1 ? "it counts" : "they count"} for nobody.
      </p>
      <div className="mt-2 flex flex-col gap-2">
        {matches.map((match) => (
          <MatchCard key={match.uuid} match={match} driverUuid={driverUuid} />
        ))}
      </div>
    </DetailPageSection>
  );
}
