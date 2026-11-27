"use client";

import type { ReactNode } from "react";

import { httpStatusOf } from "@/shared/lib";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { IconFileSearch01, IconLink03 } from "@/shared/ui/icons";

/** `503` — "E-signing isn't set up yet (Documenso is not connected)." */
export const isEsignNotConnected = (error: unknown) => httpStatusOf(error) === 503;

/** A dashed empty state in the section's look: icon, title, one line, an optional action. */
export function EsignSettingsEmpty({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <Empty className="rounded-xl border border-dashed border-line bg-surface">
      <EmptyHeader>
        <EmptyMedia
          variant="icon"
          className="rounded-full bg-surface-secondary text-label-secondary"
        >
          {icon}
        </EmptyMedia>
        <EmptyTitle className="text-base font-semibold text-label">{title}</EmptyTitle>
        {description ? (
          <EmptyDescription className="text-sm text-label-secondary">
            {description}
          </EmptyDescription>
        ) : null}
      </EmptyHeader>
      {children ? <EmptyContent>{children}</EmptyContent> : null}
    </Empty>
  );
}

/** The 503 empty state — the backend's sentence as sent. */
export function EsignNotConnected({ error }: { error: unknown }) {
  return (
    <EsignSettingsEmpty
      icon={<IconLink03 aria-hidden />}
      title="Documenso is not connected"
      description={getErrorMessage(error)}
    />
  );
}

/** No documents and no packages yet: start from Rooler's starters (the action is the caller's). */
export function EsignStartersEmpty({ children }: { children?: ReactNode }) {
  return (
    <EsignSettingsEmpty
      icon={<IconFileSearch01 aria-hidden />}
      title="No documents or packages yet"
      description="Start from Rooler's starter documents and packages (a company driver package, an owner-operator package and a first-day form), then make them yours. Or write a document, or import a PDF."
    >
      {children}
    </EsignSettingsEmpty>
  );
}
