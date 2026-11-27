"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { AssigneeSelect } from "@/entities/member";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import { Switch } from "@/shared/ui/components/switch";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/shared/ui/components/drawer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/components/sheet";
import {
  Form,
  FormControl,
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

import { taskSchema, type TaskFormValues } from "../model/task-schema";
import {
  TASK_KIND_INFO,
  TASK_KIND_VALUES,
  TASK_OWNER_INFO,
  TASK_OWNER_OPTIONS,
} from "../model/labels";
import { OffboardingTaskOwner } from "../model/types";
import type { DraftTask } from "../model/builder-state";

export interface TaskEditorPanelProps {
  open: boolean;
  task: DraftTask | null;
  onClose: () => void;
  onSave: (values: TaskFormValues) => void;
}

function toFormValues(task: DraftTask): TaskFormValues {
  return {
    title: task.title,
    description: task.description,
    instructions: task.instructions,
    is_required: task.is_required,
    requires_document_upload: task.requires_document_upload,
    requires_approval: task.requires_approval,
    requires_scheduling: task.requires_scheduling,
    task_owner: task.task_owner,
    kind: task.kind,
    default_assignee_user_uuid: task.default_assignee_user_uuid,
    estimated_duration_hours: task.estimated_duration_hours,
    due_days_from_stage_entry: task.due_days_from_stage_entry,
  };
}

const DESCRIPTION =
  "A single action the departing driver — or someone on the team — needs to complete in this stage.";

export function TaskEditorPanel({ open, task, onClose, onSave }: TaskEditorPanelProps) {
  const isMobile = useIsMobile();

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema) as unknown as Resolver<TaskFormValues>,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (task) form.reset(toFormValues(task));
  }, [task, form]);

  const owner = form.watch("task_owner");
  const showAssigneePicker = owner === OffboardingTaskOwner.custom;
  const ownerHelper = TASK_OWNER_INFO[owner]?.helper;
  const requiresApproval = form.watch("requires_approval");
  const kind = form.watch("kind");

  // Approval implies the existence of evidence to approve. Keep both switches
  // in sync so the editor doesn't allow contradictory states.
  useEffect(() => {
    if (requiresApproval && !form.getValues("requires_document_upload")) {
      form.setValue("requires_document_upload", true, { shouldValidate: false });
    }
  }, [requiresApproval, form]);

  const title = task && task.title ? "Edit task" : "New task";

  const onSubmit = (values: TaskFormValues) => {
    onSave({
      ...values,
      default_assignee_user_uuid:
        values.task_owner === OffboardingTaskOwner.custom
          ? values.default_assignee_user_uuid
          : null,
    });
    onClose();
  };

  const formBody = (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
        <div className="space-y-4">
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Title <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input {...field} placeholder="Return truck key + fuel card" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Textarea {...field} rows={2} placeholder="Short context for the task" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="instructions"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Instructions</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    rows={3}
                    placeholder="Detailed steps shown to the task owner"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="task_owner"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Owner</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {TASK_OWNER_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {ownerHelper ? (
                  <p className="text-xs text-muted-foreground">{ownerHelper}</p>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="kind"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Task type</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {TASK_KIND_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {TASK_KIND_INFO[value].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {kind ? (
                  <p className="text-xs text-muted-foreground">{TASK_KIND_INFO[kind].helper}</p>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />

          {showAssigneePicker ? (
            <FormField
              control={form.control}
              name="default_assignee_user_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Default assignee</FormLabel>
                  <FormControl>
                    <AssigneeSelect
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pick a person"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="due_days_from_stage_entry"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Due days from stage entry</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={0}
                      value={field.value ?? ""}
                      onChange={(e) => {
                        const v = e.target.value;
                        field.onChange(v === "" ? null : Number(v));
                      }}
                      placeholder="3"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="estimated_duration_hours"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Estimated hours</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={0}
                      value={field.value ?? ""}
                      onChange={(e) => {
                        const v = e.target.value;
                        field.onChange(v === "" ? null : Number(v));
                      }}
                      placeholder="1"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="is_required"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel>Required</FormLabel>
                  <p className="text-sm text-muted-foreground">
                    Must be completed before the stage can advance.
                  </p>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="requires_document_upload"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel>Requires document</FormLabel>
                  <p className="text-sm text-muted-foreground">
                    Owner uploads a file as evidence the task is done.
                  </p>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="requires_approval"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel>Requires approval</FormLabel>
                  <p className="text-sm text-muted-foreground">
                    A reviewer signs off on the uploaded document.
                  </p>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="requires_scheduling"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel>Requires appointment</FormLabel>
                  <p className="text-sm text-muted-foreground">
                    Blocks completion until a date, time and place are booked — the backend enforces
                    this one, unlike the document switch.
                  </p>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />
        </div>

        <div className="flex items-center justify-end gap-2 border-t pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save task</Button>
        </div>
      </form>
    </Form>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{DESCRIPTION}</DrawerDescription>
          </DrawerHeader>
          <div className="max-h-[80vh] overflow-y-auto px-4 pb-4">{formBody}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Sheet open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <SheetContent className="!max-w-md overflow-y-auto">
        <SheetHeader className="mt-6">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{DESCRIPTION}</SheetDescription>
        </SheetHeader>
        <div className="py-4">{formBody}</div>
      </SheetContent>
    </Sheet>
  );
}
