"use client";

import { useState } from "react";

import type { AppHrSchemasCandidateCandidateRead as CandidateRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { RatingStars, showApiErrorToast } from "@/shared/ui";

import { useUpdateCandidateMutation } from "../../../hooks/use-candidate-mutations";

/**
 * Main info's "Rating" row (Figma 5388:96732): with `candidate:update` the
 * stars set the rating in place — the picked value shows at once and stays
 * through the save; without it, the read-only meter (or the card's "--").
 * Clearing it is the Edit dialog's.
 */
export function CandidateRatingField({
  candidate,
  empty,
}: {
  candidate: CandidateRead;
  /** The card's "no value" mark, for a reader who cannot rate. */
  empty: string;
}) {
  const canUpdate = useCan(PERMISSIONS.CANDIDATE_UPDATE);
  const update = useUpdateCandidateMutation();
  const [picked, setPicked] = useState<number | null>(null);

  if (!canUpdate) {
    return candidate.rating == null ? empty : <RatingStars rating={candidate.rating} />;
  }

  const save = (rating: number) => {
    setPicked(rating);
    update.mutate(
      { uuid: candidate.uuid, data: { rating } },
      {
        onError: (error) => showApiErrorToast(error, "Could not save the rating"),
        onSettled: () => setPicked(null),
      },
    );
  };

  return (
    <RatingStars
      rating={picked ?? candidate.rating}
      onChange={save}
      disabled={update.isPending}
      label={`Rating of ${candidate.full_name || "the candidate"}`}
    />
  );
}
