"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { IconAlertTriangle, IconPhone } from "@/shared/ui/icons";
import {
  TriggerVoiceCallButton,
  recipientPhones,
  type TriggerCallOwner,
} from "@/entities/voice-assistant";

import type { ShopPlaceRead } from "../../../model/shop-types";
import { shopQuoteFormSchema, type ShopQuoteFormValues } from "../../../model/shop-form-schemas";

export interface SelectShopDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  place: ShopPlaceRead | null;
  /** Owner for the "Call" shortcut — the AI call placed before typing the quote. */
  owner: TriggerCallOwner | null;
  /**
   * Seeds the form; select replaces both wholesale, so both always travel.
   * Null unless this is the already-selected shop being revised — a quote is
   * one shop's number and must never pre-fill under another shop's name.
   */
  currentQuotedPrice: string | null;
  currentQuotedFor: string | null;
  /** True when this search already has a selected_place — warn about replacing. */
  isReplacing: boolean;
  isSaving: boolean;
  onConfirm: (values: { quotedPrice: string | null; quotedFor: string | null }) => void;
}

/**
 * The quote a human types after phoning the shop.
 *
 * Two backend rules shape this dialog:
 *  - Google Places carries NO pricing. Every number here was spoken by a person
 *    on the phone, which is why the copy says so out loud — a dispatcher must
 *    never read this figure as something the search returned.
 *  - `select` REPLACES the selection and the quote wholesale: fields left out
 *    of the request come back null, they are not "kept". So the form always
 *    submits both fields, and is seeded only when the caller says this is the
 *    same shop being re-quoted.
 */
export function SelectShopDialog({
  open,
  onOpenChange,
  place,
  owner,
  currentQuotedPrice,
  currentQuotedFor,
  isReplacing,
  isSaving,
  onConfirm,
}: SelectShopDialogProps) {
  const form = useForm<ShopQuoteFormValues>({
    resolver: zodResolver(shopQuoteFormSchema) as unknown as Resolver<ShopQuoteFormValues>,
    defaultValues: { quoted_price: "", quoted_for: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const { reset } = form;
  /* Re-seed each time the dialog opens on a shop — the dialog instance outlives
     the row it was opened from. */
  useEffect(() => {
    if (open) {
      reset({ quoted_price: currentQuotedPrice ?? "", quoted_for: currentQuotedFor ?? "" });
    }
  }, [open, place?.place_id, currentQuotedPrice, currentQuotedFor, reset]);

  const handleValidSubmit = (values: ShopQuoteFormValues) => {
    onConfirm({
      // Passed through EXACTLY as typed: the backend wants a 2-dp decimal
      // string, and any arithmetic here would round it through a binary float.
      quotedPrice: values.quoted_price.trim() || null,
      quotedFor: values.quoted_for.trim() || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>{isReplacing ? "Change repair shop" : "Select repair shop"}</DialogTitle>
          <DialogDescription>
            {place?.name ?? "This shop"}
            {place?.address ? ` — ${place.address}` : ""}
          </DialogDescription>
        </DialogHeader>

        {/* Nested dialog: the AI-call form stacks over this one (Radix). */}
        {place?.phone && owner ? (
          <TriggerVoiceCallButton
            owner={owner}
            presetToNumbers={recipientPhones(place.phone)}
            label={`Call ${place.phone}`}
            icon={IconPhone}
            variant="outline"
            size="sm"
            className="self-start [&_svg]:size-4"
          />
        ) : null}

        {isReplacing ? (
          <p className="flex items-start gap-2 rounded-lg bg-surface-secondary px-3 py-2 text-sm text-label-secondary">
            <IconAlertTriangle
              className="mt-0.5 size-4 shrink-0 text-accent-orange"
              aria-hidden="true"
            />
            This replaces the shop currently chosen for this search, along with its quote.
          </p>
        ) : null}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleValidSubmit)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="quoted_price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Quoted price</FormLabel>
                  <FormControl>
                    <Input {...field} inputMode="decimal" autoComplete="off" placeholder="450.00" />
                  </FormControl>
                  <FormDescription>
                    What the shop quoted you on the phone — Google doesn&apos;t publish prices.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="quoted_for"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>What the quote covers</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={2} placeholder="e.g. brake pad replacement" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving || !place?.place_id}>
                {isSaving ? <Spinner className="mr-1" /> : null}
                {isReplacing ? "Save selection" : "Select shop"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
