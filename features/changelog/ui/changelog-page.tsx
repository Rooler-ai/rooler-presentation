"use client";

import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/components/badge";

import {
  CHANGELOG,
  CHANGE_KIND_LABEL,
  CHANGE_KIND_ORDER,
  type ChangeKind,
  type ChangelogRelease,
} from "../model/changelog";

const KIND_CLASS: Record<ChangeKind, string> = {
  new: "border-transparent bg-primary-disabled-light text-primary",
  improved: "border-transparent bg-accent-green/15 text-accent-green",
  fixed: "border-line bg-surface-secondary text-label-secondary",
};

function ReleaseCard({ release }: { release: ChangelogRelease }) {
  return (
    <article className="rounded-[14px] border border-line bg-surface p-5">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-base font-semibold text-label">Version {release.version}</h2>
        <time dateTime={release.date} className="text-sm text-label-tertiary">
          {formatDate(release.date)}
        </time>
      </header>
      {release.title ? <p className="mt-1 text-sm text-label-secondary">{release.title}</p> : null}

      <div className="mt-4 grid gap-4">
        {CHANGE_KIND_ORDER.map((kind) => {
          const items = release.items.filter((item) => item.kind === kind);
          if (items.length === 0) return null;
          return (
            <section key={kind} className="grid gap-2">
              <Badge variant="outline" className={cn("w-fit font-medium", KIND_CLASS[kind])}>
                {CHANGE_KIND_LABEL[kind]}
              </Badge>
              <ul className="grid gap-2">
                {items.map((item) => (
                  <li key={item.text} className="flex gap-2 text-sm leading-6 text-label">
                    <span aria-hidden className="mt-[11px] size-1 shrink-0 rounded-full bg-line" />
                    <span>
                      {item.area ? (
                        <span className="mr-1.5 text-label-tertiary">{item.area} ·</span>
                      ) : null}
                      {item.text}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </article>
  );
}

/**
 * "What's new" — the releases from `model/changelog.ts`, newest first. Nothing in
 * the app links here yet; the team opens `/{companyId}/changelog` directly.
 */
export function ChangelogPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-8">
      <header className="grid gap-1">
        <h1 className="text-xl font-semibold text-label">What&apos;s new</h1>
        <p className="text-sm text-label-secondary">
          New features, improvements and fixes in Rooler — newest first.
        </p>
      </header>

      {CHANGELOG.length === 0 ? (
        <p className="text-sm text-label-tertiary">Nothing here yet.</p>
      ) : (
        CHANGELOG.map((release) => <ReleaseCard key={release.version} release={release} />)
      )}
    </div>
  );
}
