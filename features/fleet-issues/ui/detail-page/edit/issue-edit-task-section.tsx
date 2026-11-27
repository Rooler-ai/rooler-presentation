"use client";

import type { UseFormReturn } from "react-hook-form";

import type { EditIssueDetailFormValues } from "@/shared/schemas";
import { EditTextField } from "@/shared/ui";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Textarea } from "@/shared/ui/components/textarea";

export interface IssueEditTaskSectionProps {
  form: UseFormReturn<EditIssueDetailFormValues>;
}

/**
 * Edit face of the description strip — the issue's name and note.
 *
 * Deliberately wears the SAME `flex flex-col gap-2 bg-surface p-4` card frame
 * as {@link IssueDescriptionSection}: pressing Edit must not move the cards
 * around it, and the old `EditCardShell` cannot be used here because its own
 * `bg-surface p-3` card would double-pad the column and jump the page 4px.
 *
 * Save and Cancel are NOT here — they live in the page header, because one
 * draft covering the whole page can only have one place to commit. The `form`
 * MUST be the page's shared instance: this is one of three `Form` mounts of it
 * (here, the pin field under the map, and the rail), and a fresh `useForm`
 * would leave Save diffing a form nobody typed into.
 */
export function IssueEditTaskSection({ form }: IssueEditTaskSectionProps) {
  return (
    <section className="flex flex-col gap-2 bg-surface p-4">
      {/* "Task", not "Description": this face carries the name too. */}
      <h2 className="text-lg/6 font-semibold text-label">Task</h2>
      <Form {...form}>
        <div className="flex flex-col gap-3">
          <EditTextField control={form.control} name="title" label="Name" required />
          <FormField
            control={form.control}
            name="note"
            render={({ field }) => (
              <FormItem className="min-w-0 flex-1">
                <FormControl>
                  <Textarea
                    {...field}
                    rows={5}
                    placeholder="Add a description…"
                    aria-label="Description"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </Form>
    </section>
  );
}
