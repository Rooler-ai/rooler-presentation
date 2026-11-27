"use client";

import React, { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import type { RecruitmentSourceRead } from "@/entities/hr-pipeline";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Switch } from "@/shared/ui/components/switch";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/components/sheet";
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/shared/ui/components/drawer";
import { getErrorMessage } from "@/shared/lib/errors";

import {
  sourceFormSchema,
  sourceFormValuesToCreate,
  sourceFormValuesToUpdate,
  sourceToFormValues,
  type SourceFormValues,
} from "../model/source-form-schema";
import { useCreateSourceMutation, useUpdateSourceMutation } from "../hooks/use-source-mutations";

export interface SourceFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the drawer edits this source; otherwise it creates a new one. */
  source?: RecruitmentSourceRead | null;
}

export function SourceFormDrawer({ open, onOpenChange, source = null }: SourceFormDrawerProps) {
  const isMobile = useIsMobile();
  const isEdit = Boolean(source);
  const createMutation = useCreateSourceMutation();
  const updateMutation = useUpdateSourceMutation();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const form = useForm<SourceFormValues>({
    resolver: zodResolver(sourceFormSchema) as unknown as Resolver<SourceFormValues>,
    defaultValues: sourceToFormValues(source),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (!open) return;
    form.reset(sourceToFormValues(source));
  }, [open, source, form]);

  const handleOpenChange = (value: boolean) => {
    if (!value) form.reset(sourceToFormValues(null));
    onOpenChange(value);
  };

  const handleSubmit = async (values: SourceFormValues) => {
    try {
      if (source) {
        await updateMutation.mutateAsync({
          uuid: source.uuid,
          data: sourceFormValuesToUpdate(values),
        });
        showSuccessToast("Source updated.");
      } else {
        await createMutation.mutateAsync(sourceFormValuesToCreate(values));
        showSuccessToast("Source created.");
      }
      handleOpenChange(false);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const title = isEdit ? "Edit Source" : "Create Source";
  const submitLabel = isEdit ? "Save Changes" : "Create Source";

  const body = (
    <div className="grid gap-6 py-2">
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Name</FormLabel>
            <FormControl>
              <Input
                {...field}
                value={field.value ?? ""}
                placeholder="e.g. Indeed, Referral, Career Fair…"
                className="h-8 text-sm"
                autoComplete="off"
              />
            </FormControl>
            <FormDescription>How a candidate arrived at the company.</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="is_active"
        render={({ field }) => (
          <FormItem className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <FormLabel>Active</FormLabel>
              <FormDescription>Inactive sources are hidden from candidate forms.</FormDescription>
            </div>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </FormControl>
          </FormItem>
        )}
      />
    </div>
  );

  const footer = (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={isSubmitting}
        onClick={() => handleOpenChange(false)}
      >
        Cancel
      </Button>
      <Button type="submit" size="sm" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            Saving…
          </>
        ) : (
          submitLabel
        )}
      </Button>
    </>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange}>
        <DrawerContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)}>
              <DrawerHeader className="text-left">
                <DrawerTitle>{title}</DrawerTitle>
              </DrawerHeader>
              <div className="max-h-[75vh] overflow-y-auto px-4">{body}</div>
              <DrawerFooter className="flex-row justify-end gap-2">{footer}</DrawerFooter>
            </form>
          </Form>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent className="flex !max-w-md flex-col overflow-y-auto">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="flex min-h-0 flex-1 flex-col">
            <SheetHeader className="mt-6">
              <SheetTitle>{title}</SheetTitle>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-1">{body}</div>
            <SheetFooter className="flex-row justify-end gap-2">{footer}</SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
