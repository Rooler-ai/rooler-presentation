"use client";

import type { ReactNode } from "react";

import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { Button } from "@/shared/ui/components/button";
import { IconAlertTriangle } from "@/shared/ui/icons";

import { PublicCard } from "./public-card";

export type PublicLinkErrorCopy = {
  /** 404 — the link (token, code) is unknown. */
  notFoundTitle: string;
  notFoundDescription: string;
  /** 410 — expired or replaced; the backend's message wins, this is its fallback. */
  goneTitle: string;
  goneFallback: string;
};

/**
 * A public link that did not open, in a centred {@link PublicCard}: 404 =
 * unknown link, 410 = expired or replaced (the backend's message, which
 * usually says what to do next), anything else = a connection problem with
 * "Try again". The page passes its own words — the hiring pages speak to a
 * driver or an employer, the binder view to a roadside officer. `action`
 * replaces the retry button (e.g. "Open the documents again" on a closed view).
 */
export function PublicLinkError({
  error,
  onRetry,
  copy,
  action,
}: {
  error: unknown;
  onRetry: () => unknown;
  copy: PublicLinkErrorCopy;
  action?: ReactNode;
}) {
  const status = httpStatusOf(error);
  const isLinkProblem = status === 404 || status === 410;
  const title =
    status === 410
      ? copy.goneTitle
      : status === 404
        ? copy.notFoundTitle
        : "Could not open this page";
  const description =
    status === 410
      ? getApiErrorMessage(error, copy.goneFallback)
      : status === 404
        ? copy.notFoundDescription
        : "Check your connection and try again.";

  return (
    <PublicCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface-card text-accent-orange">
        <IconAlertTriangle className="size-6" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">{title}</h1>
        <p className="text-sm font-medium text-label-tertiary">{description}</p>
      </div>
      {action ??
        (isLinkProblem ? null : (
          <Button type="button" variant="outline" onClick={onRetry} className="rounded-xl px-3">
            Try again
          </Button>
        ))}
    </PublicCard>
  );
}
