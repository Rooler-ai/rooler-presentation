import { TruncatedText } from "@/shared/ui";
import { IconMail02, IconPhone } from "@/shared/ui/icons";

import type { CandidateRow } from "../../model/candidate-row";
import { EmptyCell } from "./empty-cell";

/** Contact column: the email over the phone number (a `tel:` link), each behind its icon. */
export function ContactCell({ row }: { row: CandidateRow }) {
  if (!row.email && !row.phone) return <EmptyCell />;
  return (
    <span className="flex min-w-0 flex-col gap-1.5 text-xs/4 text-label">
      {row.email ? (
        <span className="flex min-w-0 items-center gap-1">
          <IconMail02 aria-hidden className="size-4 shrink-0 text-label-secondary" />
          <TruncatedText>{row.email}</TruncatedText>
        </span>
      ) : null}
      {row.phone ? (
        <span className="flex min-w-0 items-center gap-1">
          <IconPhone aria-hidden className="size-4 shrink-0 text-label-secondary" />
          <a
            href={`tel:${row.phone.replace(/[^\d+]/g, "")}`}
            className="truncate underline [text-underline-position:from-font] hover:text-primary"
          >
            {row.phone}
          </a>
        </span>
      ) : null}
    </span>
  );
}
