"use client";

import { useEffect, useState } from "react";

import { AssigneesPicker, useAssigneeNames } from "@/entities/member";
import { cn } from "@/shared/lib/cn";
import { DateTimeField, FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { IconChevronDown } from "@/shared/ui/icons";

import { DURATION_MAX, DURATION_MIN, futureInstant } from "../../../../../lib/event-step";

export interface ScheduleEventValues {
  /** ISO instant, in the future. */
  scheduledAt: string;
  durationMinutes: number;
  location: string | null;
  /** The staff who run it (schedule only — a reschedule keeps the staff). */
  staffUserUuids: string[];
  notifyDriver: boolean;
}

/**
 * Schedule (or reschedule) an orientation / road test: a future date and
 * time, the duration (15–720 min), where, who runs it (one or several staff),
 * and whether the driver
 * gets a text and an email (quiet hours apply). A reschedule replaces the
 * event with a new one; the old one stays as history.
 */
export function ScheduleEventDialog({
  open,
  onOpenChange,
  title,
  confirmLabel,
  withStaff,
  initialLocation,
  initialDuration,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  confirmLabel: string;
  /** Show the staff picker — the reschedule request takes no staff. */
  withStaff: boolean;
  initialLocation?: string | null;
  initialDuration?: number;
  isPending: boolean;
  onConfirm: (values: ScheduleEventValues) => void;
}) {
  const [when, setWhen] = useState("");
  const [duration, setDuration] = useState("60");
  const [location, setLocation] = useState("");
  const [staff, setStaff] = useState<string[]>([]);
  // The picker hands back uuids; its picks name them on the trigger.
  const { namesOf, remember } = useAssigneeNames();
  const staffNames = namesOf(staff).join(", ");
  const [notify, setNotify] = useState(true);

  // A fresh form each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setWhen("");
    setDuration(String(initialDuration ?? 60));
    setLocation(initialLocation ?? "");
    setStaff([]);
    setNotify(true);
  }, [open, initialDuration, initialLocation]);

  const scheduledAt = futureInstant(when);
  const minutes = Number(duration);
  const durationOk =
    Number.isInteger(minutes) && minutes >= DURATION_MIN && minutes <= DURATION_MAX;
  const canSave = scheduledAt !== null && durationOk && !isPending;

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      keepOnOutsidePress
      footer={
        <Button
          disabled={!canSave}
          onClick={() =>
            scheduledAt &&
            onConfirm({
              scheduledAt,
              durationMinutes: minutes,
              location: location.trim() || null,
              staffUserUuids: staff,
              notifyDriver: notify,
            })
          }
        >
          {confirmLabel}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm/5 font-medium text-label">Date and time</span>
          <DateTimeField value={when} onChange={setWhen} />
          {when && scheduledAt === null ? (
            <p className="text-xs/4.5 text-accent-red">Pick a date in the future.</p>
          ) : null}
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm/5 font-medium text-label">Duration, minutes</span>
          <Input
            type="number"
            inputMode="numeric"
            min={DURATION_MIN}
            max={DURATION_MAX}
            step={15}
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
          />
          {!durationOk ? (
            <p className="text-xs/4.5 text-accent-red">
              Between {DURATION_MIN} and {DURATION_MAX} minutes.
            </p>
          ) : null}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm/5 font-medium text-label">Location</span>
          <Input
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="Dallas terminal"
          />
        </label>
        {withStaff ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm/5 font-medium text-label">Run by</span>
            <AssigneesPicker live staffOnly value={staff} onChange={setStaff} onPick={remember}>
              <button
                type="button"
                aria-label={`Run by: ${staffNames || "nobody"}. Change`}
                className="flex h-9 w-full min-w-0 items-center gap-2 rounded-md border border-line bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-primary data-[state=open]:border-primary"
              >
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate text-left",
                    staffNames ? "text-label" : "text-label-tertiary",
                  )}
                >
                  {staffNames || "Pick people from your team"}
                </span>
                <IconChevronDown className="size-4 shrink-0 text-label-secondary" aria-hidden />
              </button>
            </AssigneesPicker>
          </div>
        ) : null}
        <label className="flex cursor-pointer items-center gap-2 text-sm/5 font-medium text-label">
          <Checkbox checked={notify} onCheckedChange={(next) => setNotify(next === true)} />
          Text and email the driver
        </label>
      </div>
    </FormModal>
  );
}
