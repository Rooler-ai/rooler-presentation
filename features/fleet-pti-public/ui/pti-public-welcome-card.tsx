"use client";

import type { ReactNode } from "react";

import { Button } from "@/shared/ui/components/button";
import { PublicCard } from "@/shared/ui/public-page";

import type { PTIOccurrenceRead } from "../model/types";

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-7 items-center justify-center rounded-full border border-line bg-surface-card px-3 text-xs font-semibold whitespace-nowrap text-label">
      {children}
    </span>
  );
}

const VEHICLE_TYPE_LABEL: Record<string, string> = {
  truck: "Truck",
  trailer: "Trailer",
};

/**
 * The no-login link's intro card, before the driver starts answering — name,
 * which truck/trailer this covers and how many steps, then "Start
 * inspection". The vehicle(s) come straight off the occurrence's own steps,
 * so there's nothing to ask the driver that the link doesn't already know.
 */
export function PtiPublicWelcomeCard({
  occurrence,
  resuming,
  onStart,
}: {
  occurrence: PTIOccurrenceRead;
  /** Some steps already have answers — this link was opened before. */
  resuming: boolean;
  onStart: () => void;
}) {
  const steps = occurrence.steps ?? [];
  const total = occurrence.total_steps ?? steps.length;
  const photoSteps = steps.filter((s) => s.max_photos > 0).length;

  const vehicles = new Map<string, string>();
  for (const step of steps) {
    if (!step.vehicle) continue;
    const label = `${VEHICLE_TYPE_LABEL[step.vehicle.type] ?? step.vehicle.type} ${step.vehicle.number}`;
    vehicles.set(step.vehicle.uuid, label);
  }

  return (
    <PublicCard className="flex flex-col gap-4 p-4 md:p-6">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold tracking-wide text-label-tertiary uppercase">
          Pre-trip inspection
        </p>
        <h1 className="text-xl leading-7 font-bold text-label md:text-2xl">
          {resuming ? "Welcome back" : "Welcome"}
          {occurrence.driver?.full_name ? `, ${occurrence.driver.full_name}` : ""}.
        </h1>
        <p className="text-sm text-label-secondary">
          {occurrence.template_name ?? "A quick, guided inspection"} — due {occurrence.due_date}.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {[...vehicles.values()].map((label) => (
          <Chip key={label}>{label}</Chip>
        ))}
        <Chip>
          {total} step{total === 1 ? "" : "s"}
        </Chip>
        {photoSteps > 0 ? (
          <Chip>
            {photoSteps} photo step{photoSteps === 1 ? "" : "s"}
          </Chip>
        ) : null}
      </div>

      <p className="text-sm text-label-secondary">
        Walk through one step at a time — follow the example photo where one&apos;s given. Answers
        save as you go, so you can stop and pick this same link back up later.
      </p>

      <Button
        type="button"
        onClick={onStart}
        className="h-12 w-full cursor-pointer rounded-full text-base font-semibold shadow-none"
      >
        {resuming ? "Continue inspection" : "Start inspection"}
      </Button>
    </PublicCard>
  );
}
