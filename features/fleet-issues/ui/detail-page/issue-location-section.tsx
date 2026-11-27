"use client";

import { useReverseGeocodedAddress } from "@/shared/hooks";
import { Form } from "@/shared/ui/components/form";

import { IssueMap } from "./issue-map";
import { IssuePinField } from "./edit/issue-pin-field";
import { useIssueShops } from "./shops/issue-shops-context";

/**
 * "Location" card (Figma 3267:71864) — the first card of the main column: the
 * one map on this page, and everything that describes it.
 *
 * There used to be two — a location pin on the Main tab and a shop-results map
 * on the Repair shops tab, drawing the same coordinate twice. This is that pin
 * WITH the shops around it: one surface answering both "where did it break
 * down" and "what is near it". The map, the shop column's result rows and the
 * rail's summary all read one piece of shop state, so it comes from
 * {@link useIssueShops} rather than props (no props at all: the page's edit
 * draft and mode ride in the same context) — which is also why the map follows
 * the DRAFT pin while editing (`map.latitude` / `map.longitude`).
 *
 * The address is a geocoder's guess at the nearest place; the decimals beside it
 * are what was actually stored, so both stay on screen — a summary row beside
 * the heading rather than a card sitting on top of the map. Not in the mock,
 * kept because it is the only place the stored pin is legible.
 *
 * While editing, the pin field renders directly UNDER the map and the map
 * follows the draft, so the operator watches the marker land as they pick an
 * address. Hiding the map in edit mode would re-create the two-maps problem
 * inside a single screen.
 */
export function IssueLocationSection() {
  const { form, isEditing, hasSavedPin, map } = useIssueShops();
  const {
    latitude,
    longitude,
    places,
    activePlaceId,
    selectedPlaceId,
    isSelectionLive,
    onActivate,
  } = map;

  const { address, isResolving } = useReverseGeocodedAddress(latitude, longitude);
  const hasPin = latitude != null && longitude != null;
  const shopCount = places.length;

  return (
    <section className="flex flex-col gap-2 bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg/6 font-semibold text-label">Location</h2>
        {hasPin ? (
          <span className="flex min-w-0 items-center gap-1.5 text-sm/5 text-label-tertiary">
            {address ? (
              <span className="truncate">{address}</span>
            ) : isResolving ? (
              <span className="truncate">Locating…</span>
            ) : null}
            <span className="shrink-0 tabular-nums">
              {latitude.toFixed(5)}, {longitude.toFixed(5)}
            </span>
            {shopCount ? (
              <span className="shrink-0">
                · {shopCount} {shopCount === 1 ? "shop" : "shops"}
              </span>
            ) : null}
          </span>
        ) : null}
      </div>

      <IssueMap
        latitude={latitude}
        longitude={longitude}
        places={places}
        activePlaceId={activePlaceId}
        selectedPlaceId={selectedPlaceId}
        isSelectionLive={isSelectionLive}
        onActivate={onActivate}
      />

      {/* The pin is not telemetry: nothing auto-fills it, and the backend never
          derives it from the truck's live position. It is set by hand, and
          repair-shop search is gated on it existing — so a pinless issue says
          what to do about it rather than leaving an empty map unexplained. */}
      {!hasSavedPin && !isEditing ? (
        <p className="text-sm/5 text-label-tertiary">
          Set where the truck was — repair-shop search needs it. Use Edit to add the pin.
        </p>
      ) : null}

      {isEditing ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm/5 font-medium text-label-tertiary">
            Search an address to drop the pin. Repair-shop search needs it.
          </p>
          {/* The pin field's THIRD mount of the page's one RHF instance (the
              description face and the rail are the others). `FormItem` /
              `FormControl` / `FormMessage` read `useFormContext`, and nothing
              between here and the page provides it — so without this provider
              pressing Edit throws. Never a fresh `useForm`: Save diffs THIS
              draft. */}
          <Form {...form}>
            <IssuePinField form={form} />
          </Form>
        </div>
      ) : null}
    </section>
  );
}
