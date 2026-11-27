"use client";

import { useMemo, useState } from "react";

import {
  AddDriverReviewDialog,
  EASY_TO_WORK_WITH_NOTE,
  useDriverBehavioralScoreView,
  useDriverReviewsQuery,
} from "@/entities/driver-behavioral-score";
import type { DriverReviewRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { RatingStars, companyColumn, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { IconPlus } from "@/shared/ui/icons";

import { HrTableSection, indexColumn } from "./driver-hr-tables";

/**
 * The driver's reviews on the HR tab (`GET /drivers/{uuid}/reviews`, newest
 * first): the 1–5 stars a team member gave, who and for which day, the note —
 * and the company when several are selected. They feed "Easy to work with"
 * in the behavioral score, which counts once two different people have
 * reviewed the driver (said while the list is empty). "Add review"
 * (`driver_review:write`) opens the dialog; reviews can't be edited or
 * deleted. Shown only for a driver at a company with `driver:read` +
 * `driver_score:read`: a pool driver has no reviews (its list answers 422).
 */
export function DriverHrReviews({
  driverUuid,
  driverName,
}: {
  driverUuid: string;
  driverName: string | null;
}) {
  const behavioral = useDriverBehavioralScoreView(driverUuid);
  const atCompany = behavioral.status === "ready";
  const reviews = useDriverReviewsQuery(driverUuid, atCompany);
  const canWrite = useCan(PERMISSIONS.DRIVER_REVIEW_WRITE);
  const showCompany = useShowCompanyColumn();
  const [addOpen, setAddOpen] = useState(false);

  const columns = useMemo<ColumnDef<DriverReviewRead>[]>(
    () => [
      indexColumn<DriverReviewRead>(),
      {
        id: "score",
        header: () => <span>Rating</span>,
        cell: ({ row }) => <RatingStars rating={row.original.score} />,
        size: 120,
        minSize: 100,
        enableSorting: false,
      },
      {
        id: "author",
        header: () => <span>Reviewed by</span>,
        cell: ({ row }) => {
          const author = row.original.author_name ?? "Former team member";
          return (
            <span className="block truncate" title={author}>
              {author}
            </span>
          );
        },
        size: 200,
        minSize: 140,
        enableSorting: false,
      },
      {
        id: "reviewed_on",
        header: () => <span>Day</span>,
        cell: ({ row }) => <span>{formatDate(row.original.reviewed_on)}</span>,
        size: 130,
        minSize: 110,
        enableSorting: false,
      },
      {
        id: "note",
        header: () => <span>Note</span>,
        cell: ({ row }) => (
          <span
            className="block max-w-[420px] truncate text-label-secondary"
            title={row.original.note ?? undefined}
          >
            {row.original.note?.trim() || "—"}
          </span>
        ),
        size: 320,
        minSize: 160,
        enableSorting: false,
      },
      ...(showCompany
        ? [companyColumn<DriverReviewRead>((row) => row.company, { enableSorting: false })]
        : []),
    ],
    [showCompany],
  );

  if (!atCompany) return null;

  return (
    <>
      <HrTableSection
        title="Reviews"
        tableId={`driver-hr-reviews-${driverUuid}`}
        columns={columns}
        rows={reviews.data ?? []}
        isLoading={reviews.isLoading}
        getRowId={(row) => row.uuid}
        action={
          canWrite ? (
            <Button variant="outline" className="h-9 px-3" onClick={() => setAddOpen(true)}>
              <IconPlus className="size-4" aria-hidden="true" />
              Add review
            </Button>
          ) : undefined
        }
        emptyState={
          <p className="px-3 py-6 text-center text-sm text-label-secondary">
            {reviews.isError
              ? "Couldn’t load the reviews."
              : `No reviews yet. ${EASY_TO_WORK_WITH_NOTE}`}
          </p>
        }
      />
      {canWrite ? (
        <AddDriverReviewDialog
          driverUuid={driverUuid}
          driverName={driverName}
          open={addOpen}
          onOpenChange={setAddOpen}
        />
      ) : null}
    </>
  );
}
