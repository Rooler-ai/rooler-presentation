"use client";

import { useEffect, useState } from "react";

import type { EventResultRequest, EventResultRequestOutcome } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Textarea } from "@/shared/ui/components/textarea";

import {
  EVENT_OUTCOMES,
  ROAD_TEST_OPERATIONS,
  type EventStepKey,
} from "../../../../../lib/event-step";

const ALL_OPERATIONS = ROAD_TEST_OPERATIONS.map((op) => op.key);

/**
 * The inline "Record result" (docs/guides/hr/02b): road test passed / failed /
 * no-show, orientation attended / no-show, plus a note. A road test pass fills
 * the 391.31 certificate the backend files to Documents, so it asks for the
 * power unit (required), the trailer types, the miles and the operations
 * covered (all on by default — the certificate prints each one).
 */
export function RecordResultDialog({
  open,
  onOpenChange,
  stepKey,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stepKey: EventStepKey;
  isPending: boolean;
  onConfirm: (body: EventResultRequest) => void;
}) {
  const [outcome, setOutcome] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [powerUnit, setPowerUnit] = useState("");
  const [trailers, setTrailers] = useState("");
  const [miles, setMiles] = useState("");
  const [operations, setOperations] = useState<string[]>(ALL_OPERATIONS);

  useEffect(() => {
    if (!open) return;
    setOutcome(null);
    setNote("");
    setPowerUnit("");
    setTrailers("");
    setMiles("");
    setOperations(ALL_OPERATIONS);
  }, [open]);

  const certificate = stepKey === "road_test" && outcome === "passed";
  const milesValue = miles.trim() === "" ? null : Number(miles);
  const milesOk = milesValue === null || (milesValue > 0 && milesValue <= 2000);
  const canSave =
    outcome !== null && !isPending && (!certificate || (powerUnit.trim() !== "" && milesOk));

  const toggle = (key: string, on: boolean) =>
    setOperations((prev) => (on ? [...prev, key] : prev.filter((k) => k !== key)));

  const submit = () => {
    if (!outcome) return;
    onConfirm({
      outcome: outcome as EventResultRequestOutcome,
      note: note.trim() || null,
      road_test: certificate
        ? {
            power_unit_type: powerUnit.trim(),
            trailer_types: trailers.trim() || null,
            miles: milesValue,
            operations,
          }
        : null,
    });
  };

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={stepKey === "road_test" ? "Record road test result" : "Record orientation result"}
      keepOnOutsidePress
      footer={
        <Button disabled={!canSave} onClick={submit}>
          Save result
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <RadioGroup
          value={outcome ?? ""}
          onValueChange={setOutcome}
          aria-label="Result"
          className="flex flex-wrap gap-2"
        >
          {EVENT_OUTCOMES[stepKey].map((option) => (
            <label
              key={option.value}
              className={cn(
                "flex h-9 cursor-pointer items-center gap-[7px] rounded-xl border bg-surface px-3 text-sm/5 font-medium",
                outcome === option.value ? "border-primary text-primary" : "border-line text-label",
              )}
            >
              <RadioGroupItem value={option.value} />
              {option.label}
            </label>
          ))}
        </RadioGroup>

        {certificate ? (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm/5 font-medium text-label">Power unit</span>
              <Input
                value={powerUnit}
                onChange={(event) => setPowerUnit(event.target.value)}
                placeholder="Tractor"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm/5 font-medium text-label">Trailer types</span>
              <Input
                value={trailers}
                onChange={(event) => setTrailers(event.target.value)}
                placeholder="53' dry van"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm/5 font-medium text-label">Approximate miles</span>
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={2000}
                value={miles}
                onChange={(event) => setMiles(event.target.value)}
              />
              {!milesOk ? (
                <p className="text-xs/4.5 text-accent-red">Between 1 and 2,000 miles.</p>
              ) : null}
            </label>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm/5 font-medium text-label">
                Operations covered
              </legend>
              {ROAD_TEST_OPERATIONS.map((op) => (
                <label
                  key={op.key}
                  className="flex cursor-pointer items-start gap-2 text-sm/5 font-medium text-label"
                >
                  <Checkbox
                    className="mt-0.5"
                    checked={operations.includes(op.key)}
                    onCheckedChange={(next) => toggle(op.key, next === true)}
                  />
                  {op.label}
                </label>
              ))}
            </fieldset>
          </>
        ) : null}

        <label className="flex flex-col gap-1.5">
          <span className="text-sm/5 font-medium text-label">Note</span>
          <Textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Who ran it, what went well…"
            rows={3}
          />
        </label>
      </div>
    </FormModal>
  );
}
