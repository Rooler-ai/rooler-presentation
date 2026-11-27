"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { z } from "zod";

import { FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Textarea } from "@/shared/ui/components/textarea";

import {
  COACH_EVENTS_LIMIT,
  useCoachDriverEvents,
  type CoachableEvent,
} from "../hooks/use-driver-coaching";
import { formatEventTime } from "../lib/event-format";
import { COACHING_METHOD_OPTIONS, coachedFormSchema } from "../model/review";

const coachEventsSchema = coachedFormSchema.extend({
  event_uuids: z
    .array(z.string())
    .min(1, "Choose at least one event.")
    .max(COACH_EVENTS_LIMIT, `Choose up to ${COACH_EVENTS_LIMIT} events.`),
  note: coachedFormSchema.shape.note.max(2000, "Keep the note under 2,000 characters."),
});
type CoachEventsValues = z.infer<typeof coachEventsSchema>;

const FOOTER_BUTTON = "h-9 rounded-[10px]";
const FORM_ID = "safety-coach-events-form";

const eventsWord = (count: number) => (count === 1 ? "event" : "events");

/**
 * "Coach N events" (handoff 10, Coaching › Several at once): the driver's
 * events waiting for coaching, all checked, one method and one note. All or
 * nothing on the server; a failure keeps the dialog open (the hook toasts).
 */
export function CoachEventsDialog({
  driverUuid,
  events,
  timeZone,
  open,
  onOpenChange,
}: {
  driverUuid: string;
  events: readonly CoachableEvent[];
  timeZone: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const coach = useCoachDriverEvents(driverUuid);
  const form = useForm<CoachEventsValues>({
    resolver: zodResolver(coachEventsSchema) as unknown as Resolver<CoachEventsValues>,
    defaultValues: { event_uuids: [], method: undefined, note: "" },
  });

  // Every event checked each time the dialog opens.
  useEffect(() => {
    if (open) {
      form.reset({
        event_uuids: events.slice(0, COACH_EVENTS_LIMIT).map((event) => event.uuid),
        method: undefined,
        note: "",
      });
    }
    // Only on open: a refetch while it is open must not undo the user's choices.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const selected = form.watch("event_uuids");

  const submit = (values: CoachEventsValues) =>
    coach
      .mutateAsync({ event_uuids: values.event_uuids, method: values.method, note: values.note })
      .then(
        () => onOpenChange(false),
        () => undefined,
      );

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Coach events"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className={FOOTER_BUTTON}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            className={FOOTER_BUTTON}
            disabled={coach.isPending || selected.length === 0}
          >
            {coach.isPending
              ? "Saving…"
              : `Coach ${selected.length} ${eventsWord(selected.length)}`}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="event_uuids"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Events</FormLabel>
                <ul className="flex max-h-60 flex-col divide-y divide-line overflow-y-auto rounded-[10px] border border-line">
                  {events.slice(0, COACH_EVENTS_LIMIT).map((event) => {
                    const checked = field.value.includes(event.uuid);
                    const id = `coach-event-${event.uuid}`;
                    return (
                      <li key={event.uuid}>
                        <label
                          htmlFor={id}
                          className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-sm/5"
                        >
                          <Checkbox
                            id={id}
                            className="mt-0.5"
                            checked={checked}
                            onCheckedChange={(next) =>
                              field.onChange(
                                next === true
                                  ? [...field.value, event.uuid]
                                  : field.value.filter((uuid) => uuid !== event.uuid),
                              )
                            }
                          />
                          <span className="flex min-w-0 flex-col">
                            <span className="font-medium text-label">
                              {event.label} · {formatEventTime(event.occurred_at, timeZone)}
                            </span>
                            {event.detail ? (
                              <span className="text-label-secondary">{event.detail}</span>
                            ) : null}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="method"
            render={({ field }) => (
              <FormItem>
                <FormLabel>How did you coach?</FormLabel>
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choose a method" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {COACHING_METHOD_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="note"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Coaching note</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    placeholder="Went over each clip together and agreed on what to do differently."
                    className="min-h-24 resize-none"
                  />
                </FormControl>
                <FormDescription>The driver sees it in the app.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormModal>
  );
}
