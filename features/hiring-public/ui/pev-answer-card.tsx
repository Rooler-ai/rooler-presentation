import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { IconBuilding07, IconClock } from "@/shared/ui/icons";

import {
  accidentPlace,
  accidentsSummary,
  goodFaithText,
  type PevPublicAnswer,
} from "../model/pev-review";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * One previous employer: what the driver listed, what the employer confirmed
 * (dates, position, accidents with details) and who answered when — or, for a
 * request closed with a good-faith effort, why there is no answer.
 */
export function PevAnswerCard({ answer }: { answer: PevPublicAnswer }) {
  const answered = answer.status === "answered";

  return (
    <PublicCard className="flex flex-col gap-3" aria-label={answer.employer_name}>
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-label-tertiary">
          <IconBuilding07 className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="text-base leading-5.5 font-semibold text-label">{answer.employer_name}</h2>
          <p className="text-[13px] leading-4.5 font-medium text-label-tertiary md:text-sm md:leading-5">
            {[answer.dates_claimed ? `You listed ${answer.dates_claimed}` : null, answer.reference]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
            answered
              ? "border-line bg-surface-card text-accent-green"
              : "border-line bg-surface-secondary text-label-secondary",
          )}
        >
          {answered ? "Answered" : "No answer"}
        </span>
      </div>

      {answered ? (
        <>
          <dl className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
            <Fact label="Dates they confirmed">{answer.dates_confirmed || "Not given"}</Fact>
            <Fact label="Position they confirmed">{answer.position_confirmed || "Not given"}</Fact>
            <Fact label="Accidents" wide>
              {accidentsSummary(answer)}
            </Fact>
          </dl>

          {answer.accidents.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {answer.accidents.map((accident, index) => (
                <li
                  key={`${accident.occurred_on ?? "date"}-${index}`}
                  className="flex flex-col gap-0.5 rounded-xl border border-line bg-surface-card px-3 py-2"
                >
                  <span className="text-sm font-semibold text-label">
                    {[
                      accident.occurred_on ? formatDate(accident.occurred_on) : "Date not given",
                      accidentPlace(accident),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {accident.description ? (
                    <span className="text-sm font-medium text-label-secondary">
                      {accident.description}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}

          <p className="text-[13px] leading-4.5 font-medium text-label-tertiary">
            {[
              answer.answered_by ? `Answered by ${answer.answered_by}` : "Answered",
              answer.answered_at ? `on ${formatDate(answer.answered_at)}` : null,
            ]
              .filter(Boolean)
              .join(" ")}
          </p>
        </>
      ) : (
        <div className="flex items-start gap-2 rounded-2xl border border-line bg-surface-card px-3 py-2.5">
          <IconClock className="mt-0.5 size-4 shrink-0 text-label-tertiary" />
          <p className="text-sm font-medium text-label-secondary">{goodFaithText(answer)}</p>
        </div>
      )}
    </PublicCard>
  );
}

function Fact({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-0.5 bg-surface px-3 py-2.5", wide && "sm:col-span-2")}>
      <dt className="text-xs font-medium text-label-tertiary">{label}</dt>
      <dd className="text-sm font-semibold text-label">{children}</dd>
    </div>
  );
}
