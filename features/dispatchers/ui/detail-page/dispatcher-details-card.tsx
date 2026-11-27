"use client";

import { useQueryClient } from "@tanstack/react-query";

import {
  dispatcherDisplayName,
  dispatcherKeys,
  dispatcherOnlineBadge,
  dispatcherStatusBadge,
  useUpdateDispatcherMutation,
  type Dispatcher,
} from "@/entities/dispatcher";
import { TagControl } from "@/entities/tag";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import {
  CopyValue,
  DetailSideCard,
  DetailSideCardRow,
  RatingStars,
  StatusBadge,
  showApiErrorToast,
} from "@/shared/ui";
import { Badge } from "@/shared/ui/components/badge";

import { teamsLine } from "../../model/rail";

/** The Figma rail renders an unset value as `---`, not an em dash. */
const DASH = "---";

/** 120px label column — the Figma rail's, narrower than the shared 132px default. */
const LABEL = "w-[120px]";

/**
 * "Dispatch Information" card of the dispatcher detail rail (Figma
 * 3579:64702): the person's name and contact (both phones — the second is the
 * member's `phone_2`), the team(s), the office's 1–5 rating (a picker with
 * `dispatcher:update`, a meter without) and the tags (`owner_type:
 * "dispatchers"`, keyed by the user uuid) — the four rows BAC-429 brought back
 * on the member projection — then the rows the member model adds: their one
 * organization role, membership status with presence, and the SELECTED
 * companies they can dispatch for (under `?company=<a>` the figures on the
 * page cover <a> only while this row names every selected company the member
 * reaches).
 */
export function DispatcherDetailsCard({ dispatcher }: { dispatcher: Dispatcher }) {
  const email = dispatcher.user.email;
  const phone = dispatcher.user.phone;
  const status = dispatcherStatusBadge(dispatcher.status);
  const online = dispatcherOnlineBadge(dispatcher.is_online ?? false);
  const companies = dispatcher.companies ?? [];
  const teams = teamsLine(dispatcher.teams);

  const canUpdate = useCan(PERMISSIONS.DISPATCHER_UPDATE);
  const update = useUpdateDispatcherMutation(dispatcher.uuid);
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  // The backend logs `tag_added` / `tag_removed` on the member (BAC-517): the
  // Activity tab's feed refetches, as it does after the rating / phone PATCH.
  const refreshActivity = () =>
    void queryClient.invalidateQueries({
      queryKey: dispatcherKeys.activity(scopeKey, dispatcher.uuid),
    });
  const setRating = (rating: number | null) =>
    update.mutate(
      { rating },
      { onError: (error) => showApiErrorToast(error, "Couldn't save the rating") },
    );

  return (
    <DetailSideCard title="Dispatch Information">
      <DetailSideCardRow label="Name:" labelClassName={LABEL}>
        {dispatcherDisplayName(dispatcher)}
      </DetailSideCardRow>
      <DetailSideCardRow label="Email:" labelClassName={LABEL}>
        {email ? <CopyValue value={email} copyTitle="email" /> : DASH}
      </DetailSideCardRow>
      <DetailSideCardRow label="Phone number 1:" labelClassName={LABEL}>
        {phone ? <CopyValue value={phone} copyTitle="phone number" /> : DASH}
      </DetailSideCardRow>
      <DetailSideCardRow label="Phone number 2:" labelClassName={LABEL}>
        {dispatcher.phone_2 ? (
          <CopyValue value={dispatcher.phone_2} copyTitle="second phone number" />
        ) : (
          DASH
        )}
      </DetailSideCardRow>
      <DetailSideCardRow label="Part of team:" labelClassName={LABEL}>
        {teams ?? DASH}
      </DetailSideCardRow>
      <DetailSideCardRow label="Rating:" labelClassName={LABEL}>
        {canUpdate ? (
          <span className="flex items-center gap-3">
            <RatingStars
              rating={dispatcher.rating}
              onChange={setRating}
              disabled={update.isPending}
              label="Rating"
            />
            {dispatcher.rating != null ? (
              // The picker can only raise or lower; `null` is the backend's "unrated".
              <button
                type="button"
                onClick={() => setRating(null)}
                disabled={update.isPending}
                className="cursor-pointer text-xs text-label-secondary hover:text-label hover:underline disabled:cursor-default"
              >
                Clear
              </button>
            ) : null}
          </span>
        ) : dispatcher.rating != null ? (
          <RatingStars rating={dispatcher.rating} />
        ) : (
          DASH
        )}
      </DetailSideCardRow>
      <DetailSideCardRow label="Tags:" labelClassName={LABEL}>
        {/* The control owns its tags (`GET /tags` by owner) and gates attach / detach on the tag permissions. */}
        <TagControl
          ownerType="dispatchers"
          ownerUuid={dispatcher.uuid}
          onChanged={refreshActivity}
        />
      </DetailSideCardRow>
      <DetailSideCardRow label="Role:" labelClassName={LABEL}>
        {dispatcher.role?.name || DASH}
      </DetailSideCardRow>
      <DetailSideCardRow label="Status:" labelClassName={LABEL}>
        <span className="flex flex-wrap items-center gap-3">
          <StatusBadge label={status.label} color={status.dotColor} />
          <StatusBadge
            label={online.label}
            color={online.dotColor}
            className="font-normal text-label-secondary"
          />
        </span>
      </DetailSideCardRow>
      <DetailSideCardRow label="Dispatches for:" labelClassName={LABEL}>
        {companies.length ? (
          <span className="flex flex-wrap gap-1">
            {companies.map((company) => (
              <Badge key={company.uuid} variant="secondary">
                {company.name}
              </Badge>
            ))}
          </span>
        ) : (
          DASH
        )}
      </DetailSideCardRow>
    </DetailSideCard>
  );
}
