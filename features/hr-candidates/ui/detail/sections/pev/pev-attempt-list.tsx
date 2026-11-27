import type { ComponentType, SVGProps } from "react";

import type { PevAttemptRead } from "@/shared/api/generated/models";
import { formatDate, titleCase } from "@/shared/lib/format";
import { IconFile06, IconLink03, IconMail02, IconPhone, IconPrinter } from "@/shared/ui/icons";

import { pevAttemptDay, pevAttemptDetail } from "../../../../lib/pev-lines";

type Channel = { label: string; icon: ComponentType<SVGProps<SVGSVGElement>> };

/**
 * The backend's channels as the frame names and draws them — the tries'
 * (`PevAttemptBodyChannel`), a send recorded by hand (`manual`), and `web`:
 * the employer answered on their own answer page.
 */
const CHANNELS: Record<string, Channel> = {
  call: { label: "Call", icon: IconPhone },
  phone: { label: "Call", icon: IconPhone },
  email: { label: "Email", icon: IconMail02 },
  fax: { label: "Fax", icon: IconPrinter },
  mail: { label: "Mail", icon: IconMail02 },
  manual: { label: "Recorded", icon: IconFile06 },
  other: { label: "Other", icon: IconFile06 },
  web: { label: "Answer page", icon: IconLink03 },
};

const channelOf = (channel: string | null | undefined): Channel =>
  CHANNELS[channel ?? ""] ?? { label: channel ? titleCase(channel) : "Other", icon: IconFile06 };

/**
 * An employer's tries (Figma 5602:83806): a 16px-radius grey box, a row per
 * try — the channel's icon in a white 32px circle, its name (14/20), a 9px
 * rule and what it did (12/18 secondary), its day on the right. Oldest
 * first, as the backend keeps them — a call the assistant is asked for joins
 * at the bottom (Figma 5602:84310).
 */
export function PevAttemptList({ attempts }: { attempts: PevAttemptRead[] }) {
  if (attempts.length === 0) return null;
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface-card">
      {attempts.map((attempt, index) => {
        const { label, icon: Icon } = channelOf(attempt.channel);
        const day = pevAttemptDay(attempt);
        return (
          <li
            key={`${attempt.at ?? ""}-${index}`}
            className="flex items-center justify-between gap-3 p-3"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-label">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <p className="flex min-w-0 flex-wrap items-center gap-x-1.5">
                <span className="text-sm/5 font-medium text-label">{label}</span>
                <span aria-hidden="true" className="h-2.25 w-px bg-line" />
                <span className="text-xs/4.5 font-medium text-label-secondary">
                  {pevAttemptDetail(attempt)}
                </span>
              </p>
            </div>
            {day ? (
              <time
                dateTime={day}
                className="shrink-0 text-xs/4.5 font-medium whitespace-nowrap text-label-secondary"
              >
                {formatDate(day)}
              </time>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
