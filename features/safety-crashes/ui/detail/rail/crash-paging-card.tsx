"use client";

import { SafetyToneChip } from "@/entities/safety";
import type { CrashDetail } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { DetailSideCard, ScopedLink, TruncatedText } from "@/shared/ui";
import { IconBell } from "@/shared/ui/icons";

import { pagesChip, pagesFootnote } from "../../../lib/crash-main";
import { pagingRowView, pagingSetupNotice, ROLES_HREF } from "../../../lib/crash-paging";

/**
 * Who was paged (Figma 6166:97436; FRONTEND-322 #8, #21): the chip —
 * Acknowledged, Closed once every page is, else Waiting — the notice when no
 * designated employer representative is set (with a link to the roles), a card
 * per page (bell, name, its state and time, its level and role with the DER in
 * the primary colour, when it went out and how, why a text or push didn't go),
 * then the footnote (`pages_line`). Times are in the crash's zone.
 */
export function CrashPagingCard({ crash }: { crash: CrashDetail }) {
  const pages = crash.pages ?? [];
  const chip = pagesChip(pages);
  const notice = pagingSetupNotice(crash.paging_setup, pages.length > 0);

  return (
    <DetailSideCard
      title="Who was paged"
      divider={false}
      contentClassName="gap-2"
      action={chip ? <SafetyToneChip label={chip.label} tone={chip.tone} /> : null}
    >
      {notice ? (
        <p className="rounded-xl border border-accent-orange/40 bg-accent-orange/5 px-3 py-2 text-xs/4 font-medium text-label">
          {notice}.{" "}
          <ScopedLink href={ROLES_HREF} className="text-primary hover:underline">
            Open roles
          </ScopedLink>
        </p>
      ) : null}
      {pages.length === 0 ? (
        <p className="text-sm/5 font-medium text-label-secondary">Nobody was paged.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {pages.map((page) => {
              const view = pagingRowView(page, crash);
              return (
                <li
                  key={page.uuid}
                  className="flex flex-col gap-1 rounded-2xl border border-line bg-surface-card p-2 font-medium"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface">
                      <IconBell className="size-4 text-label" aria-hidden />
                    </span>
                    <TruncatedText className="min-w-0 flex-1 text-sm/5 font-semibold text-label">
                      {view.name}
                    </TruncatedText>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <SafetyToneChip label={view.state.label} tone={view.state.tone} />
                      {view.time ? (
                        <SafetyToneChip label={view.time} tone={view.state.tone} />
                      ) : null}
                    </span>
                  </div>
                  <p
                    className={cn(
                      "text-xs/4",
                      view.der ? "font-semibold text-primary" : "text-label-secondary",
                    )}
                  >
                    {view.role}
                  </p>
                  {view.line ? <p className="text-xs/4 text-label-secondary">{view.line}</p> : null}
                  {view.reasons.map((reason) => (
                    <p key={reason} className="text-xs/4 text-label-tertiary">
                      {reason}
                    </p>
                  ))}
                </li>
              );
            })}
          </ul>
          <p className="text-xs/4 font-medium text-label-tertiary">{pagesFootnote(crash)}</p>
        </>
      )}
    </DetailSideCard>
  );
}
