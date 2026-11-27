"use client";

import type { ReactNode } from "react";

import type { CloseOutRead } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { IconBuilding07 } from "@/shared/ui/icons";

import { stateReturnView } from "../../lib/state-return";
import { CloseOutStatePolicyForm } from "./close-out-state-policy-form";
import { CloseOutStateSendForm } from "./close-out-state-send-form";

const PILL_CLASS = {
  todo: "border-accent-orange text-accent-orange",
  done: "border-accent-green text-accent-green",
} as const;

function CardShell({
  title,
  pill,
  tone,
  children,
}: {
  title: string;
  pill: string;
  tone: keyof typeof PILL_CLASS;
  children: ReactNode;
}) {
  return (
    <section
      aria-label="Return to the state"
      className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-tertiary">
          <IconBuilding07 className="size-5 text-label" aria-hidden="true" />
        </span>
        <h3 className="min-w-0 flex-1 text-base/6 font-semibold text-label">{title}</h3>
        <span
          className={cn(
            "shrink-0 rounded-full border px-2 py-0.5 text-xs/4 font-semibold",
            PILL_CLASS[tone],
          )}
        >
          {pill}
        </span>
      </div>
      {children}
    </section>
  );
}

const NO_PERMISSION =
  "Someone with permission to update inspections (inspection:update) can do this.";

/**
 * After the repairs are signed (§36): does the inspecting state want the
 * signed report back, and has it gone. By `state_return.status`:
 * `unknown_policy` asks the once-per-state question, `to_send` emails the
 * report (address prefilled, editable), `sent` says where and when,
 * `not_requested` says it stays on file. Nothing shows before signing.
 * Actions need `inspection:update`.
 */
export function CloseOutStateReturnCard({
  inspectionUuid,
  closeOut,
}: {
  inspectionUuid: string;
  closeOut: CloseOutRead;
}) {
  const canUpdate = useCan(PERMISSIONS.INSPECTION_UPDATE);
  const view = stateReturnView(closeOut);

  switch (view.kind) {
    case "hidden":
      return null;

    case "ask_policy":
      return (
        <CardShell
          title={`Does ${view.stateName} want the signed report back?`}
          pill="Needs an answer"
          tone="todo"
        >
          <p className="text-sm/5 font-medium text-label-secondary">
            Some states ask carriers to return the signed inspection report; others don&apos;t.
            Answer once for {view.stateName} and every inspection there follows it.
          </p>
          {!view.stateCode ? (
            <p role="status" className="text-sm/5 font-medium text-label-tertiary">
              This inspection has no state, so the question can&apos;t be answered here. Add the
              state to the inspection first.
            </p>
          ) : canUpdate ? (
            <CloseOutStatePolicyForm
              key={view.stateCode}
              stateCode={view.stateCode}
              stateName={view.stateName}
              suggestedEmail={view.suggestedEmail}
            />
          ) : (
            <p className="text-sm/5 font-medium text-label-tertiary">{NO_PERMISSION}</p>
          )}
        </CardShell>
      );

    case "to_send":
      return (
        <CardShell title={`Send the signed report to ${view.stateName}`} pill="To send" tone="todo">
          <p className="text-sm/5 font-medium text-label-secondary">
            {view.stateName} asks for signed reports back. It goes by email with the signed PDF
            attached.
          </p>
          {canUpdate ? (
            <CloseOutStateSendForm
              key={view.to}
              inspectionUuid={inspectionUuid}
              stateName={view.stateName}
              defaultTo={view.to}
            />
          ) : (
            <p className="text-sm/5 font-medium text-label-tertiary">{NO_PERMISSION}</p>
          )}
        </CardShell>
      );

    case "sent":
      return (
        <CardShell title={`Returned to ${view.stateName}`} pill="Sent" tone="done">
          <p className="text-sm/5 font-medium text-label-secondary">
            Sent{view.to ? ` to ${view.to}` : ""}
            {view.returnedAt ? ` on ${formatDateTime(view.returnedAt)}` : ""}.
          </p>
        </CardShell>
      );

    case "not_requested":
      return (
        <CardShell title="Kept on file" pill="Not requested" tone="done">
          <p className="text-sm/5 font-medium text-label-secondary">
            {view.stateName === "the state" ? "The state doesn't" : `${view.stateName} doesn't`} ask
            for it — the signed report is kept on file.
          </p>
        </CardShell>
      );
  }
}
