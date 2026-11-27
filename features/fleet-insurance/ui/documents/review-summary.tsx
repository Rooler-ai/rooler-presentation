"use client";

import type { InsuranceDocumentDetail, PageRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import {
  DetailFactStrip,
  GridTable,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
} from "@/shared/ui";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { DetailPageSection } from "@/shared/ui/detail";
import { IconAlertTriangle, IconInfoCircle } from "@/shared/ui/icons";

import { formatPageList, pageReasonLabel } from "../../lib/documents";
import { capitalize } from "@/shared/lib/format";

type Notice = { key: string; tone: "warn" | "info"; text: string };

/** What a person still has to look at, in the review's own words (guide 06). */
const reviewNotices = (doc: InsuranceDocumentDetail): Notice[] => {
  const { review } = doc;
  const notices: Notice[] = [];
  if (review.unconfirmed_vins > 0) {
    notices.push({
      key: "unconfirmed",
      tone: "warn",
      text: `${review.unconfirmed_vins} VIN${review.unconfirmed_vins === 1 ? " isn't" : "s aren't"} an exact match — decide each one below, or tick "VINs checked" when confirming.`,
    });
  }
  if (review.total_mismatch) {
    notices.push({
      key: "total",
      tone: "warn",
      text: `The list states ${review.stated_total ?? "?"} vehicles, ${review.read_total ?? doc.vins_read} were read.`,
    });
  }
  if ((review.count_mismatch_pages?.length ?? 0) > 0) {
    notices.push({
      key: "count-pages",
      tone: "warn",
      text: `Counts differ from what the page states on ${formatPageList(review.count_mismatch_pages)}.`,
    });
  }
  if ((review.low_confidence_pages?.length ?? 0) > 0) {
    notices.push({
      key: "low-confidence",
      tone: "warn",
      text: `Low-confidence reading on ${formatPageList(review.low_confidence_pages)} — compare those pages with the file.`,
    });
  }
  if ((review.skipped_sheets?.length ?? 0) > 0) {
    notices.push({
      key: "sheets",
      tone: "warn",
      text: `Sheets with data but no VIN column were skipped: ${review.skipped_sheets?.join(", ")}.`,
    });
  }
  if ((review.rejected?.length ?? 0) > 0) {
    const count = review.rejected?.length ?? 0;
    notices.push({
      key: "rejected",
      tone: "warn",
      text: `${count} line${count === 1 ? " was" : "s were"} rejected — add any real vehicle by hand.`,
    });
  }
  if ((review.vins_without_coverage ?? 0) > 0) {
    notices.push({
      key: "coverage",
      tone: "warn",
      text: `${review.vins_without_coverage} VIN${review.vins_without_coverage === 1 ? "" : "s"} name no coverage — pick the coverage when confirming.`,
    });
  }
  if (review.terms_unconfirmed) {
    notices.push({
      key: "terms",
      tone: "warn",
      text: "The coverage terms read from the page need confirming.",
    });
  }
  if ((review.duplicates_removed ?? 0) > 0) {
    notices.push({
      key: "duplicates",
      tone: "info",
      text: `${review.duplicates_removed} duplicate line${review.duplicates_removed === 1 ? "" : "s"} removed (same VIN).`,
    });
  }
  if (doc.vpic_available === false) {
    notices.push({
      key: "vpic",
      tone: "info",
      text: "NHTSA vPIC couldn't be reached — year and make weren't checked.",
    });
  }
  return notices;
};

/**
 * The review summary of a read document: counts, what still needs a person
 * (unconfirmed VINs, count mismatches, low-confidence pages, skipped sheets,
 * rejected lines, lines without a coverage) and the page-by-page reading.
 */
export function ReviewSummary({ doc }: { doc: InsuranceDocumentDetail }) {
  const notices = reviewNotices(doc);
  const pages = doc.pages ?? [];
  const { review } = doc;

  return (
    <DetailPageSection title="Review">
      <div className="flex flex-col gap-3">
        <DetailFactStrip
          items={[
            {
              label: "VINs read",
              value:
                review.stated_total !== null && review.stated_total !== undefined
                  ? `${doc.vins_read} of ${review.stated_total} stated`
                  : String(doc.vins_read),
            },
            { label: "Matched by themselves", value: String(doc.vins_auto_matched) },
            { label: "To check", value: String(review.unconfirmed_vins) },
            { label: "Pages", value: String(pages.length || "—") },
          ]}
        />

        {notices.length > 0 ? (
          <ul className="flex flex-col gap-1.5">
            {notices.map((notice) => (
              <li
                key={notice.key}
                className={cn(
                  "flex items-start gap-2 text-sm/5 font-medium",
                  notice.tone === "warn" ? "text-label" : "text-label-secondary",
                )}
              >
                {notice.tone === "warn" ? (
                  <IconAlertTriangle
                    className="mt-0.5 size-4 shrink-0 text-accent-orange"
                    aria-hidden="true"
                  />
                ) : (
                  <IconInfoCircle
                    className="mt-0.5 size-4 shrink-0 text-label-tertiary"
                    aria-hidden="true"
                  />
                )}
                <span>{notice.text}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm/5 font-medium text-label-secondary">
            Everything was read cleanly — every VIN matched, the counts agree.
          </p>
        )}

        {pages.length > 0 ? <PagesTable pages={pages} /> : null}
      </div>
    </DetailPageSection>
  );
}

function PagesTable({ pages }: { pages: PageRead[] }) {
  return (
    <GridTable minWidth="min-w-[640px]">
      <colgroup>
        <col className="w-[70px]" />
        <col className="w-[160px]" />
        <col className="w-[80px]" />
        <col className="w-[80px]" />
        <col className="w-[110px]" />
        <col />
      </colgroup>
      <TableHeader className="bg-surface-secondary">
        <TableRow>
          <TableHead className={gridTableHeadCellClass}>Page</TableHead>
          <TableHead className={gridTableHeadCellClass}>Label</TableHead>
          <TableHead className={gridTableHeadCellClass}>Stated</TableHead>
          <TableHead className={gridTableHeadCellClass}>Read</TableHead>
          <TableHead className={gridTableHeadCellClass}>Confidence</TableHead>
          <TableHead className={gridTableHeadCellClass}>Notes</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {pages.map((page) => (
          <TableRow key={page.page}>
            <TableCell className={gridTableBodyCellClass}>{page.page}</TableCell>
            <TableCell className={gridTableBodyCellClass}>
              <span className="block truncate">{page.label ?? "—"}</span>
            </TableCell>
            <TableCell className={gridTableBodyCellClass}>{page.stated ?? "—"}</TableCell>
            <TableCell
              className={cn(gridTableBodyCellClass, page.count_mismatch && "text-accent-red")}
            >
              {page.read}
            </TableCell>
            <TableCell
              className={cn(
                gridTableBodyCellClass,
                page.confidence !== "high" && "text-accent-orange",
              )}
            >
              {capitalize(page.confidence)}
            </TableCell>
            <TableCell className={gridTableBodyCellClass}>
              <span className="block truncate text-label-secondary">
                {(page.reasons ?? []).map(pageReasonLabel).join(", ") || "—"}
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </GridTable>
  );
}
