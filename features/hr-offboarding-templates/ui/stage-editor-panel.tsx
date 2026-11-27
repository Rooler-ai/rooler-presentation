"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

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

import { stageSchema, type StageFormValues } from "../model/stage-schema";
import type { DraftStage } from "../model/builder-state";

export interface StageEditorPanelProps {
  open: boolean;
  /** Null = closed. */
  stage: DraftStage | null;
  onClose: () => void;
  onSave: (values: StageFormValues) => void;
}

function toFormValues(stage: DraftStage): StageFormValues {
  return {
    title: stage.title,
    description: stage.description,
    is_final: stage.is_final,
    expected_duration_days: stage.expected_duration_days,
    auto_progress_on_completion: stage.auto_progress_on_completion,
    notify_on_entry: stage.notify_on_entry,
  };
}

const DESCRIPTION =
  "Stages are the checkpoints a departing driver moves through — equipment return, access revocation, exit interview, final paperwork.";

export function StageEditorPanel({ open, stage, onClose, onSave }: StageEditorPanelProps) {
  const isMobile = useIsMobile();

  const form = useForm<StageFormValues>({
    resolver: zodResolver(stageSchema) as unknown as Resolver<StageFormValues>,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (stage) form.reset(toFormValues(stage));
  }, [stage, form]);

  const title = stage && stage.title ? "Edit stage" : "New stage";

  const onSubmit = (values: StageFormValues) => {
    onSave(values);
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
                  <Input {...field} placeholder="Equipment Return" />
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
                  <Textarea {...field} rows={2} placeholder="What happens in this stage" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="expected_duration_days"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Expected duration (days)</FormLabel>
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
            name="is_final"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel>Final stage</FormLabel>
                  <p className="text-sm text-muted-foreground">
                    Marks the exit checklist as done when this stage completes.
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
            name="auto_progress_on_completion"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel>Auto-advance</FormLabel>
                  <p className="text-sm text-muted-foreground">
                    Move to the next stage as soon as all required tasks here are done.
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
            name="notify_on_entry"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel>Notify on entry</FormLabel>
                  <p className="text-sm text-muted-foreground">
                    Ping owners of the tasks in this stage when it begins.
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
          <Button type="submit">Save stage</Button>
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
