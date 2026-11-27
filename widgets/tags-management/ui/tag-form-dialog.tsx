"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2 } from "lucide-react";

import { breadcrumb, httpStatusOf } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { tagFormSchema, type TagFormValues } from "@/shared/schemas";
import {
  DEFAULT_TAG_COLOR,
  TAG_COLOR_SWATCHES,
  useCreateTag,
  useUpdateTag,
  type TagRead,
} from "@/entities/tag";

interface TagFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Tag being edited; `null` creates a new tag. */
  tag: TagRead | null;
}

export function TagFormDialog({ open, onOpenChange, tag }: TagFormDialogProps) {
  const isEdit = Boolean(tag);
  const createTag = useCreateTag();
  const updateTag = useUpdateTag();

  const form = useForm<TagFormValues>({
    resolver: zodResolver(tagFormSchema) as unknown as Resolver<TagFormValues>,
    defaultValues: { name: "", color: DEFAULT_TAG_COLOR, description: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (open) {
      form.reset({
        name: tag?.name ?? "",
        color: tag?.color ?? DEFAULT_TAG_COLOR,
        description: tag?.description ?? "",
      });
    }
  }, [open, tag, form]);

  const isSubmitting = createTag.isPending || updateTag.isPending;
  const canCreate = useCan(PERMISSIONS.TAGS_CREATE);
  const canUpdate = useCan(PERMISSIONS.TAGS_UPDATE);
  const canSubmit = isEdit ? canUpdate : canCreate;

  const handleSubmit = async (values: TagFormValues) => {
    const payload = {
      name: values.name.trim(),
      color: values.color || null,
      description: values.description?.trim() || null,
    };
    try {
      if (tag) {
        await updateTag.mutateAsync({ uuid: tag.uuid, body: payload });
      } else {
        await createTag.mutateAsync(payload);
      }
      onOpenChange(false);
    } catch (error) {
      // The mutation hooks toast the reason; the dialog stays open for a retry.
      breadcrumb("ui.dialog", "tag save refused — dialog kept open", {
        status: httpStatusOf(error),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit tag" : "New tag"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem className="relative">
                  <FormLabel>
                    Name <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="e.g. Urgent" autoFocus />
                  </FormControl>
                  <FormMessage className="absolute left-0 top-full truncate text-xs leading-tight" />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="color"
              render={({ field }) => (
                <FormItem className="relative">
                  <FormLabel>Color</FormLabel>
                  <FormControl>
                    <div className="flex flex-wrap gap-2">
                      {TAG_COLOR_SWATCHES.map((swatch) => (
                        <button
                          key={swatch.value}
                          type="button"
                          aria-label={swatch.name}
                          onClick={() => field.onChange(swatch.value)}
                          className={cn(
                            "flex size-6 items-center justify-center rounded-full transition",
                            field.value === swatch.value && "ring-2 ring-ring ring-offset-1",
                          )}
                          style={{ backgroundColor: swatch.value }}
                        >
                          {field.value === swatch.value && (
                            <Check className="size-3.5 text-white" />
                          )}
                        </button>
                      ))}
                    </div>
                  </FormControl>
                  <FormMessage className="absolute left-0 top-full truncate text-xs leading-tight" />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem className="relative">
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      value={field.value ?? ""}
                      placeholder="Optional"
                      rows={2}
                    />
                  </FormControl>
                  <FormMessage className="absolute left-0 top-full truncate text-xs leading-tight" />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              {canSubmit ? (
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  {isEdit ? "Save" : "Create"}
                </Button>
              ) : null}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
