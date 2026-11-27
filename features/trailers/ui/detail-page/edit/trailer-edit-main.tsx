"use client";

import { AssigneeSelect } from "@/entities/member";
import { cn } from "@/shared/lib/cn";
import {
  EditCardShell,
  EditEntityField,
  EditFieldRow,
  EditTextField,
  EditTriStateField,
  FloatingLabel,
} from "@/shared/ui";
import {
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
} from "@/shared/ui/floating-label-field";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { IconSpeedometer03, IconTool01, IconUserCheck01 } from "@/shared/ui/icons";

import type { TrailerEditMode } from "./use-trailer-edit-mode";

/**
 * Main tab in edit mode — the truck page's pattern: the stats strip and the
 * Location & tracking card are read-only surfaces and stay hidden while
 * editing, so only the editable cards are here.
 *
 * The primary driver writes through the atomic assign-/unassign-driver pair;
 * the fleet manager rides `fleet_manager_uuid` on the trailer PATCH (BAC-320).
 * The co-driver follows the driver pairing and the dates/miles journal is
 * backend-owned — neither edits. Specifications and Aerodynamics (one form,
 * two cards) ride the same PATCH as flat fields.
 *
 * No Ownership card, unlike the truck's: a trailer's ownership lives behind
 * `/trailers/{uuid}/ownership` rather than on the read model, so it is not part
 * of this form.
 */
export function TrailerEditMain({ edit }: { edit: TrailerEditMode }) {
  const assignment = edit.forms.assignment;
  const specifications = edit.forms.specifications;

  return (
    <div className="@container">
      {/* Columns, not a grid: the cards differ a lot in height (Specifications
          is twice Aerodynamics), and a grid row is as tall as its tallest card,
          which left grey holes under the short ones. Columns pack them and the
          browser balances the heights. */}
      <div className="columns-1 gap-1 *:mb-1 *:break-inside-avoid @3xl:columns-2 @6xl:columns-3">
        <EditCardShell
          icon={IconUserCheck01}
          title="Assignment"
          hint={
            edit.isPool
              ? "In the unassigned pool — assign the trailer to a company before seating a driver."
              : "Dates and mileages are the assignment journal; the co-driver follows the driver pairing."
          }
        >
          <Form {...assignment}>
            {/* A pool trailer has no company for a driver to sit at (the seat
                routes 409) — a data state, so the field goes rather than greys out. */}
            {edit.isPool ? null : (
              <EditEntityField
                control={assignment.control}
                name="primary_driver_uuid"
                label="Primary driver"
                entityType="driver"
                params={{ showHeld: "trailer", companyUuid: edit.companyUuid }}
              />
            )}
            <FormField
              control={assignment.control}
              name="fleet_manager_uuid"
              render={({ field }) => (
                <FormItem className="group relative min-w-0 flex-1">
                  <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                    Fleet manager
                  </FloatingLabel>
                  <FormControl>
                    {/* Same 50px frame as its float-label siblings, and the
                        same rule: the trigger's content drops below the label
                        only once one is picked. */}
                    <AssigneeSelect
                      value={field.value || null}
                      onChange={(uuid) => field.onChange(uuid ?? "")}
                      companyUuid={edit.companyUuid}
                      allowNone
                      placeholder=""
                      className={cn(
                        floatingFieldSelectClassName,
                        field.value && floatingFieldFloatedPadding,
                      )}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {/* Where the trailer parks: one of its company's active parking
                sites. A pool trailer can't have one (the PATCH 422s). */}
            <EditEntityField
              control={assignment.control}
              name="home_site_uuid"
              label="Home site"
              entityType="site"
              params={{ role: "parking", companyUuid: edit.companyUuid }}
              disabled={edit.isPool}
            />
            {edit.isPool ? (
              <p className="text-xs/[18px] text-label-tertiary">
                Assign the trailer to a company first.
              </p>
            ) : null}
          </Form>
        </EditCardShell>

        <EditCardShell
          icon={IconTool01}
          title="Specifications"
          hint="Routing and the driver app's road alerts check the road against these figures."
        >
          <Form {...specifications}>
            <EditFieldRow>
              <EditTextField
                control={specifications.control}
                name="height_in"
                label="Height, in"
                inputMode="numeric"
              />
              <EditTextField
                control={specifications.control}
                name="width_in"
                label="Width, in"
                inputMode="numeric"
              />
            </EditFieldRow>
            <EditFieldRow>
              <EditTextField
                control={specifications.control}
                name="length_in"
                label="Length, in"
                inputMode="numeric"
              />
              <EditTextField
                control={specifications.control}
                name="kingpin_to_rear_axle_in"
                label="Kingpin to rear axle, in"
                inputMode="numeric"
              />
            </EditFieldRow>
            <EditFieldRow>
              <EditTextField
                control={specifications.control}
                name="axle_count"
                label="Axle count"
                inputMode="numeric"
              />
              <EditTextField
                control={specifications.control}
                name="tire_count"
                label="Tire count"
                inputMode="numeric"
              />
            </EditFieldRow>
            <EditTextField
              control={specifications.control}
              name="empty_weight_lbs"
              label="Empty weight, lbs"
              inputMode="numeric"
            />
          </Form>
        </EditCardShell>

        {/* The same form as Specifications — a card of its own so the aero
            devices read as a group. */}
        <EditCardShell
          icon={IconSpeedometer03}
          title="Aerodynamics"
          hint="A tail fairing is not counted into the trailer's length."
        >
          <Form {...specifications}>
            <EditFieldRow>
              <EditTriStateField
                control={specifications.control}
                name="has_side_skirts"
                label="Side skirts"
              />
              <EditTriStateField
                control={specifications.control}
                name="has_tail_fairing"
                label="Tail fairing"
              />
            </EditFieldRow>
          </Form>
        </EditCardShell>
      </div>
    </div>
  );
}
