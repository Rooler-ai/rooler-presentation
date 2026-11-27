"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { Form } from "@/shared/ui/components/form";
import { EditTextField } from "@/shared/ui";
import { IconSearchLg } from "@/shared/ui/icons";

import { shopSearchFormSchema, type ShopSearchFormValues } from "../../../model/shop-form-schemas";

export interface ShopSearchFormProps {
  /**
   * Whether searching is possible at all. The caller folds three rules into
   * this one flag — the issue must carry a saved lat/lng, the deployment must
   * have a Google key, and an edited pin must be committed first — and renders
   * the REASON beside the form, so this component never has to guess which of
   * them applies.
   */
  canSearch: boolean;
  isSearching: boolean;
  onSearch: (values: { query: string; radiusMiles: number | null }) => void;
}

/**
 * The search card (Figma 3267:72442): what needs fixing + how far to look, as
 * two float-label inputs over a full-width Search button. Every submit creates
 * a NEW search row on the backend — searches are immutable history, never
 * edited — so the values stay in the box after a submit: the next search is
 * usually a tweak of this one. A blank radius means Google's default.
 */
export function ShopSearchForm({ canSearch, isSearching, onSearch }: ShopSearchFormProps) {
  const form = useForm<ShopSearchFormValues>({
    resolver: zodResolver(shopSearchFormSchema) as unknown as Resolver<ShopSearchFormValues>,
    defaultValues: { query: "", radius_miles: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const disabled = !canSearch || isSearching;

  const handleValidSubmit = (values: ShopSearchFormValues) => {
    onSearch({
      query: values.query.trim(),
      radiusMiles: values.radius_miles.trim() ? Number(values.radius_miles) : null,
    });
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleValidSubmit)}
        /* Always stacked: this form lives in a 412px column, and `sm:` is
           viewport- not container-relative. */
        className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface-secondary p-3"
      >
        <EditTextField
          control={form.control}
          name="query"
          label="What needs fixing"
          disabled={disabled}
        />
        <EditTextField
          control={form.control}
          name="radius_miles"
          label="Radius (mi)"
          inputMode="numeric"
          disabled={disabled}
          sanitize={(raw) => raw.replace(/\D/g, "")}
        />
        <p className="text-xs/4 text-label-tertiary">
          Searched on Google Places around the issue&rsquo;s pin — e.g. &ldquo;truck brake
          repair&rdquo;, &ldquo;mobile tire service&rdquo;. Leave the radius blank for
          Google&rsquo;s default.
        </p>

        <Button type="submit" disabled={disabled} className="h-9 w-full gap-1.5 rounded-[10px]">
          {isSearching ? <Spinner /> : <IconSearchLg className="size-4" aria-hidden="true" />}
          Search
        </Button>
      </form>
    </Form>
  );
}
