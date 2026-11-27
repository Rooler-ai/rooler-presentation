"use client";

import { useEffect, useState } from "react";

import type { TaskYardVisit } from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { EntitySelect } from "@/shared/ui/entity-select";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";

import { useScheduleTaskMutation } from "../hooks/use-task-mutations";

const DEFAULT_PURPOSE = "separation_drop_off";

const PURPOSE_OPTIONS = [
  { value: "separation_drop_off", label: "Separation drop-off" },
  { value: "vacation_drop_off", label: "Vacation drop-off" },
  { value: "truck_change", label: "Truck change" },
  { value: "pick_up_truck", label: "Pick up truck" },
  { value: "repair", label: "Repair" },
  { value: "equipment_or_documents", label: "Equipment or documents" },
  { value: "gps_or_camera_install", label: "GPS or camera install" },
  { value: "retraining", label: "Retraining" },
  { value: "other", label: "Other" },
] as const;

export interface ScheduleTaskDialogProps {
  open: boolean;
  taskUuid: string | null;
  taskTitle: string;
  /** Existing appointment, so re-scheduling starts from what's booked. */
  scheduledAt: string | null;
  scheduledLocation: string | null;
  taskKind: string | null;
  /** The task's visit, if any: its yard and purpose prefill a reschedule. */
  yardVisit: TaskYardVisit | null;
  /** The process's company: yards are that company's parking sites. */
  companyUuid: string | null;
}

/**
 * `datetime-local` wants a local `YYYY-MM-DDTHH:mm`; the API speaks UTC ISO.
 * Convert in both directions rather than slicing the ISO string, which would
 * silently show UTC as if it were local time.
 */
function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ScheduleTaskDialog({
  open,
  taskUuid,
  taskTitle,
  scheduledAt,
  scheduledLocation,
  taskKind,
  yardVisit,
  companyUuid,
  onClose,
}: ScheduleTaskDialogProps & { onClose: () => void }) {
  const [when, setWhen] = useState("");
  const [location, setLocation] = useState("");
  const [yardUuid, setYardUuid] = useState<string | null>(null);
  const [purpose, setPurpose] = useState<string>(DEFAULT_PURPOSE);
  const mutation = useScheduleTaskMutation();
  const hasVisit = yardVisit !== null;
  const visitYard = yardVisit?.yard_uuid ?? null;
  const visitLocation = yardVisit?.location_text ?? "";
  const visitPurpose = yardVisit?.purpose ?? DEFAULT_PURPOSE;

  useEffect(() => {
    if (!open) return;
    setWhen(isoToLocalInput(scheduledAt));
    setLocation(hasVisit ? visitLocation : (scheduledLocation ?? ""));
    setYardUuid(visitYard);
    setPurpose(visitPurpose);
  }, [open, scheduledAt, scheduledLocation, hasVisit, visitYard, visitLocation, visitPurpose]);

  const isYardVisitTask = taskKind === "yard_visit";
  const showPurpose = isYardVisitTask || Boolean(yardUuid);
  const canSubmit = when.trim().length > 0 && !mutation.isPending;

  const handleSubmit = async () => {
    if (!taskUuid || !canSubmit) return;
    const parsed = new Date(when);
    if (Number.isNaN(parsed.getTime())) {
      showErrorToast("Pick a valid date and time");
      return;
    }
    try {
      await mutation.mutateAsync({
        taskUuid,
        data: {
          scheduled_at: parsed.toISOString(),
          location: yardUuid ? null : location.trim() || null,
          yard_uuid: yardUuid,
          ...(showPurpose ? { purpose } : {}),
        },
      });
      showSuccessToast("Appointment scheduled");
      onClose();
    } catch (e) {
      showApiErrorToast(e, "Could not schedule the appointment.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {scheduledAt ? "Reschedule appointment" : "Schedule appointment"}
          </DialogTitle>
          <DialogDescription>{taskTitle}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="schedule-when">
              Date &amp; time <span className="text-destructive">*</span>
            </Label>
            <Input
              id="schedule-when"
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label>Yard</Label>
            <EntitySelect
              entityType="site"
              value={yardUuid}
              onChange={setYardUuid}
              params={{ role: "parking", companyUuid }}
              placeholder="Choose a yard"
            />
            <p className="text-xs text-label-secondary">
              {isYardVisitTask
                ? "Books a yard visit. This task completes when the driver is checked in there."
                : "Picking a yard books a yard visit for this task."}
            </p>
          </div>
          {showPurpose ? (
            <div className="grid gap-2">
              <Label htmlFor="schedule-purpose">Purpose</Label>
              <Select value={purpose} onValueChange={setPurpose}>
                <SelectTrigger id="schedule-purpose" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PURPOSE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <div className="grid gap-2">
            <Label htmlFor="schedule-location">Location</Label>
            <Input
              id="schedule-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              disabled={Boolean(yardUuid)}
              placeholder={yardUuid ? "The yard's name is used" : "Main Yard"}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {mutation.isPending ? <Spinner className="mr-2" /> : null}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
