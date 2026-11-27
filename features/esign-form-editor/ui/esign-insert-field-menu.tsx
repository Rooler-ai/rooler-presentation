"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";

import type { EsignFieldRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/components/command";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";
import { IconChevronDown, IconPlus } from "@/shared/ui/icons";

import { ESIGN_FIELD_SIZES, groupFields, type EsignFieldAttrs } from "../lib/field-attrs";
import { esignFieldOptionsSchema, type EsignFieldOptionsValues } from "../model/form-header-schema";
import { ESIGN_FIELD_GROUP_DOT_CLASS } from "./esign-field-node";

const SIZE_LABEL: Record<(typeof ESIGN_FIELD_SIZES)[number], string> = {
  small: "Small",
  medium: "Medium",
  large: "Large",
  full: "Full width",
};

function FieldOptionsForm({
  field,
  onBack,
  onInsert,
}: {
  field: EsignFieldRead;
  onBack: () => void;
  onInsert: (values: EsignFieldOptionsValues) => void;
}) {
  const form = useForm<EsignFieldOptionsValues>({
    resolver: zodResolver(esignFieldOptionsSchema),
    defaultValues: { label: "", required: false, size: field.takes_size ? "medium" : null },
  });

  return (
    <Form {...form}>
      <form
        className="flex flex-col gap-3 p-3"
        onSubmit={(event) => {
          event.stopPropagation();
          void form.handleSubmit(onInsert)(event);
        }}
      >
        <p className="text-sm font-medium text-label">{field.label}</p>
        <FormField
          control={form.control}
          name="label"
          render={({ field: input }) => (
            <FormItem>
              <FormLabel>Label</FormLabel>
              <FormControl>
                <Input {...input} autoFocus placeholder="Shown in the box, e.g. Bank name" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="required"
          render={({ field: input }) => (
            <FormItem className="flex items-center justify-between gap-3">
              <FormLabel>Required</FormLabel>
              <FormControl>
                <Switch checked={input.value} onCheckedChange={input.onChange} />
              </FormControl>
            </FormItem>
          )}
        />
        {field.takes_size ? (
          <FormField
            control={form.control}
            name="size"
            render={({ field: input }) => (
              <FormItem>
                <FormLabel>Size</FormLabel>
                <Select value={input.value ?? undefined} onValueChange={input.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {ESIGN_FIELD_SIZES.map((size) => (
                      <SelectItem key={size} value={size}>
                        {SIZE_LABEL[size]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />
        ) : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onBack}>
            Back
          </Button>
          <Button type="submit" size="sm">
            Insert
          </Button>
        </div>
      </form>
    </Form>
  );
}

/**
 * "Insert field": the fields of `GET /esign/forms/fields` grouped "Filled by
 * Rooler" / "The driver fills" / "You fill". A text, number or checkbox field
 * (`takes_label`) asks for its label, required and (`takes_size`) size first.
 */
export function EsignInsertFieldMenu({
  fields,
  onInsert,
  disabled,
}: {
  fields: readonly EsignFieldRead[];
  onInsert: (attrs: EsignFieldAttrs) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<EsignFieldRead | null>(null);
  const sections = useMemo(() => groupFields(fields), [fields]);

  const insert = (attrs: EsignFieldAttrs) => {
    onInsert(attrs);
    setOpen(false);
    setPending(null);
  };

  const pick = (field: EsignFieldRead) => {
    if (field.takes_label || field.takes_size) setPending(field);
    else insert({ key: field.key, label: null, required: false, size: null });
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setPending(null);
      }}
    >
      <PopoverTrigger asChild>
        <Button type="button" size="sm" className="h-8 gap-1" disabled={disabled}>
          <IconPlus className="size-4" aria-hidden />
          Insert field
          <IconChevronDown className="size-4" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        {pending ? (
          <FieldOptionsForm
            field={pending}
            onBack={() => setPending(null)}
            onInsert={(values) =>
              insert({
                key: pending.key,
                label: values.label || null,
                required: values.required,
                size: pending.takes_size ? values.size : null,
              })
            }
          />
        ) : (
          <Command>
            <CommandInput placeholder="Search fields" />
            <CommandList className="max-h-80">
              <CommandEmpty>No field matches.</CommandEmpty>
              {sections.map((section) => (
                <CommandGroup key={section.group} heading={section.label}>
                  {section.fields.map((field) => (
                    <CommandItem
                      key={field.key}
                      value={`${field.label} ${field.key}`}
                      onSelect={() => pick(field)}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          ESIGN_FIELD_GROUP_DOT_CLASS[section.group],
                        )}
                      />
                      <span className="truncate">{field.label}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        )}
      </PopoverContent>
    </Popover>
  );
}
