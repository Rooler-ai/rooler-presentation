"use client";

import { useEffect, useState } from "react";

import type { AcceptCdlRequest } from "@/shared/api/generated/models";
import { FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Textarea } from "@/shared/ui/components/textarea";

/**
 * "Accept CDL instead" of a road test (49 CFR 391.33): the office confirms the
 * assignment involves no double / triple trailers and no tank vehicle — the
 * server doesn't derive it — and the step is waived on the verified CDL, a
 * copy of which is filed in place of the certificate.
 */
export function AcceptCdlDialog({
  open,
  onOpenChange,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isPending: boolean;
  onConfirm: (body: Omit<AcceptCdlRequest, "case_uuid">) => void;
}) {
  const [doubles, setDoubles] = useState(false);
  const [tank, setTank] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setDoubles(false);
    setTank(false);
    setNote("");
  }, [open]);

  const refused = doubles || tank;

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Accept CDL instead"
      keepOnOutsidePress
      footer={
        <Button
          disabled={refused || isPending}
          onClick={() =>
            onConfirm({
              basis: "391.33",
              doubles_or_triples: doubles,
              tank_vehicle: tank,
              note: note.trim() || null,
            })
          }
        >
          Accept CDL
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm/5 font-medium text-label-secondary">
          The verified CDL replaces the road test (49 CFR 391.33), and a copy of it is kept in the
          driver file in place of the certificate.
        </p>
        <div className="flex flex-col gap-2">
          <span className="text-sm/5 font-medium text-label">The assignment involves</span>
          <label className="flex cursor-pointer items-center gap-2 text-sm/5 font-medium text-label">
            <Checkbox checked={doubles} onCheckedChange={(next) => setDoubles(next === true)} />
            Double or triple trailers
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm/5 font-medium text-label">
            <Checkbox checked={tank} onCheckedChange={(next) => setTank(next === true)} />
            Tank vehicles
          </label>
          {refused ? (
            <p className="text-xs/4.5 text-accent-red">
              A CDL can&apos;t replace the road test for double or triple trailers or tank vehicles.
              Schedule the road test instead.
            </p>
          ) : null}
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm/5 font-medium text-label">Note</span>
          <Textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} />
        </label>
      </div>
    </FormModal>
  );
}
