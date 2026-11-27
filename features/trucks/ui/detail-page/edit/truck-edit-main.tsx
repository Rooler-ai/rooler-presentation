"use client";

import { useWatch } from "react-hook-form";

import { AssigneeSelect } from "@/entities/member";
import { cn } from "@/shared/lib/cn";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import {
  EditCardShell,
  EditDateField,
  EditEntityField,
  EditFieldRow,
  EditSelectField,
  EditTextField,
  EditTriStateField,
} from "@/shared/ui";
import { FloatingLabel } from "@/shared/ui";
import {
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
} from "@/shared/ui/floating-label-field";
import { IconBuilding07, IconSpeedometer03, IconTool01, IconUserCheck01 } from "@/shared/ui/icons";

import { OWNERSHIP_TYPE_LABELS } from "@/shared/lib/vehicle-ownership";
import { VEHICLE_TYPE_OPTIONS as KNOWN_VEHICLE_TYPE_OPTIONS } from "@/shared/lib/vehicle-type";
import { TRUCK_VEHICLE_TYPE_UNSET } from "@/shared/schemas";
import { CAB_TYPE_LABELS, toSelectOptions } from "../../../lib/truck-specifications";
import type { TruckEditMode } from "./use-truck-edit-mode";

const CAB_TYPE_OPTIONS = toSelectOptions(CAB_TYPE_LABELS);

// A select cannot hold an empty value, so "Not set" is an option of its own —
// the way back from a picked type (saved as no type).
const VEHICLE_TYPE_OPTIONS = [
  ...KNOWN_VEHICLE_TYPE_OPTIONS,
  { value: TRUCK_VEHICLE_TYPE_UNSET, label: "Not set" },
];

const OWNERSHIP_TYPE_OPTIONS = Object.entries(OWNERSHIP_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

/**
 * Main tab in edit mode — only the editable cards, the driver page's pattern:
 * the stats strip and the Location & tracking card are read-only surfaces and
 * stay hidden while editing. Ownership writes through the truck PATCH's
 * `ownership` upsert block; Specifications and Aerodynamics (one form, two
 * cards) ride the same PATCH as flat fields; the primary driver goes through the atomic assign-/unassign-driver
 * endpoints (BAC-307). The co-driver follows the driver pairing and the
 * dates/miles journal is backend-owned — neither edits.
 */
export function TruckEditMain({ edit }: { edit: TruckEditMode }) {
  const ownership = edit.forms.ownership;
  const assignment = edit.forms.assignment;
  const specifications = edit.forms.specifications;
  // An owner operator / a vendor holds the title as a record: the picker shows
  // for that type only (the backend requires its uuid, and refuses it otherwise).
  const ownershipType = useWatch({ control: ownership.control, name: "ownership_type" });

  return (
    <div className="@container">
      {/* Columns, not a grid: the cards differ a lot in height (Specifications
          is twice Aerodynamics), and a grid row is as tall as its tallest card,
          which left grey holes under the short ones. Columns pack them and the
          browser balances the heights. */}
      <div className="columns-1 gap-1 *:mb-1 *:break-inside-avoid @3xl:columns-2 @6xl:columns-3">
        <EditCardShell icon={IconBuilding07} title="Ownership">
          <Form {...ownership}>
            <EditFieldRow>
              <EditSelectField
                control={ownership.control}
                name="ownership_type"
                label="Ownership type"
                options={OWNERSHIP_TYPE_OPTIONS}
              />
              <EditTextField
                control={ownership.control}
                name="acquisition_odometer"
                label="Pickup odometer, mi"
              />
            </EditFieldRow>
            {ownershipType === "driver" && (
              <EditEntityField
                control={ownership.control}
                name="owner_driver_uuid"
                label="Owner operator"
                entityType="driver"
                params={{ companyUuid: edit.companyUuid }}
                required
              />
            )}
            {ownershipType === "vendor" && (
              <EditEntityField
                control={ownership.control}
                name="owner_vendor_uuid"
                label="Vendor"
                entityType="vendor"
                required
              />
            )}
            <EditTextField
              control={ownership.control}
              name="owner_company_name"
              label="Owner company"
            />
            <EditTextField
              control={ownership.control}
              name="owner_company_mc_number"
              label="MC number"
            />
            <EditFieldRow>
              <EditDateField
                control={ownership.control}
                name="primary_warranty_expires_on"
                label="Primary warranty"
              />
              <EditDateField
                control={ownership.control}
                name="secondary_warranty_expires_on"
                label="Secondary warranty"
              />
            </EditFieldRow>
            <EditTextField control={ownership.control} name="notes" label="Notes" />
          </Form>
        </EditCardShell>

        <EditCardShell
          icon={IconUserCheck01}
          title="Assignment"
          hint={
            edit.isPool
              ? "In the unassigned pool — assign the truck to a company before seating a driver."
              : "Dates and mileages are the assignment journal; the co-driver follows the driver pairing."
          }
        >
          <Form {...assignment}>
            {/* A pool truck has no company for a driver to sit at (the seat routes
                409) — a data state, so the field goes rather than greys out. */}
            {edit.isPool ? null : (
              <EditEntityField
                control={assignment.control}
                name="primary_driver_uuid"
                label="Primary driver"
                entityType="driver"
                params={{ showHeld: "truck", companyUuid: edit.companyUuid }}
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
            {/* Where the truck parks: one of its company's active parking sites.
                A pool truck can't have one (the PATCH 422s), so it greys out. */}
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
                Assign the truck to a company first.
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
              <EditSelectField
                control={specifications.control}
                name="vehicle_type"
                label="Vehicle type"
                options={VEHICLE_TYPE_OPTIONS}
              />
              <EditSelectField
                control={specifications.control}
                name="cab_type"
                label="Cab"
                options={CAB_TYPE_OPTIONS}
              />
            </EditFieldRow>
            {/* A row of its own: the label does not fit half a card. */}
            <EditTextField
              control={specifications.control}
              name="height_in"
              label="Overall height (incl. fairing), in"
              inputMode="numeric"
            />
            <EditFieldRow>
              <EditTextField
                control={specifications.control}
                name="width_in"
                label="Width, in"
                inputMode="numeric"
              />
              <EditTextField
                control={specifications.control}
                name="length_in"
                label="Length, in"
                inputMode="numeric"
              />
            </EditFieldRow>
            <EditFieldRow>
              <EditTextField
                control={specifications.control}
                name="gross_weight_lbs"
                label="Gross weight, lbs"
                inputMode="numeric"
              />
              <EditTextField
                control={specifications.control}
                name="empty_weight_lbs"
                label="Empty weight, lbs"
                inputMode="numeric"
              />
            </EditFieldRow>
            <EditFieldRow>
              <EditTextField
                control={specifications.control}
                name="weight_per_axle_lbs"
                label="Weight per axle, lbs"
                inputMode="numeric"
              />
              <EditTextField
                control={specifications.control}
                name="registered_weight_lbs"
                label="Registered weight, lbs"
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
            <EditFieldRow>
              <EditTextField
                control={specifications.control}
                name="fuel_tank_capacity"
                label="Fuel tank capacity, gal"
                inputMode="decimal"
              />
              <EditDateField
                control={specifications.control}
                name="in_service_on"
                label="In service since"
              />
            </EditFieldRow>
          </Form>
        </EditCardShell>

        {/* The same form as Specifications — a card of its own so the aero
            devices read as a group. */}
        <EditCardShell
          icon={IconSpeedometer03}
          title="Aerodynamics"
          hint="A roof fairing counts into the overall height."
        >
          <Form {...specifications}>
            <EditTriStateField
              control={specifications.control}
              name="has_roof_fairing"
              label="Roof fairing"
            />
          </Form>
        </EditCardShell>
      </div>
    </div>
  );
}
