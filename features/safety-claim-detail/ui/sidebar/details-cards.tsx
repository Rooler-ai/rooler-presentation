"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { usePathname, useSearchParams } from "next/navigation";
import { useForm, useWatch, type Control, type UseFormSetValue } from "react-hook-form";
import { APIProvider } from "@vis.gl/react-google-maps";
import { z } from "zod";

import type {
  ClaimDetailRead,
  ClaimUpdate,
  ClaimUpdateClaimType,
  ClaimUpdateDirection,
} from "@/shared/api/generated/models";
import { env } from "@/shared/config/env";
import { buildFromParam } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DetailSideCard,
  DetailSideCardRow,
  EditDateField,
  EditEntityField,
  EditSelectField,
  EditTextareaField,
  EditTextField,
  EditTimeField,
  FloatingLabel,
  FormModal,
  FormModalFooter,
  OutlineStatusBadge,
  PlacesAutocomplete,
  ScopedLink,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  showInfoToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { IconEdit02 } from "@/shared/ui/icons";

import { usePatchClaim } from "../../hooks/use-claim-mutation";
import { claimTypeLabel } from "../../lib/claim-labels";
import {
  dayToTimestamp,
  formatIncidentWhen,
  formatLongDate,
  timestampToDay,
  todayIso,
} from "../../lib/dates";
import { reportWriteError } from "../../lib/write-errors";
import { FormErrors, RailHeaderButton } from "../primitives";
import {
  claimLoad,
  incidentMoment,
  splitIncidentMoment,
  unitsToOffer,
  type SuggestedUnit,
} from "./claim-units";
import { DriverUnitsHint, driverUnitsSentence, useDriverUnits } from "./driver-units";

/** The rail's label column (Figma 5843:89856: 172px labels, rows 6px apart). */
export const RAIL_LABEL_CLASS = "w-[172px]";

/** Where the Details dialog opens: at the top, or at its Drivers & equipment group. */
export type DetailsDialogFocus = "units" | null;

/**
 * The rail's Details card (Figma 5843:89853): claim type, incident, truck and
 * trailer, owner and the incident file, "--" when blank (the follow-up is in
 * Main › Deadlines, not here). The
 * rows the frame's sample claim has no value for (location, load, lawsuit,
 * suit deadline, tags) and the matter's text / handling note show only when
 * the claim has them. ✎ opens the Details dialog.
 */
export function DetailsCard({
  claim,
  editOpen: editOpenProp,
  editFocus = null,
  onEditOpenChange,
}: {
  claim: ClaimDetailRead;
  /** Controlled from the screen when another panel opens the dialog (Main's "Link them"). */
  editOpen?: boolean;
  /** "units": the dialog opens scrolled to Drivers & equipment. */
  editFocus?: DetailsDialogFocus;
  onEditOpenChange?: (open: boolean) => void;
}) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const [editOpenState, setEditOpenState] = useState(false);
  const editOpen = editOpenProp ?? editOpenState;
  const setEditOpen = onEditOpenChange ?? setEditOpenState;
  const truckTrailer = [claim.truck?.truck_number, claim.trailer?.trailer_number]
    .filter(Boolean)
    .join(" · ");
  const fileUuid = claim.incident_file_uuid ?? claim.incident?.file_uuid ?? null;
  // The file page's back arrow returns here (this page's own `from` kept, so
  // its back arrow still reaches the list).
  const from = buildFromParam(usePathname(), useSearchParams(), { keepOriginFrom: true });
  const row = (label: string, value: ReactNode) => (
    <DetailSideCardRow label={label} labelClassName={RAIL_LABEL_CLASS}>
      {value}
    </DetailSideCardRow>
  );

  return (
    <DetailSideCard
      title="Details"
      action={
        canUpdate ? (
          <RailHeaderButton
            icon={IconEdit02}
            label="Edit details"
            onClick={() => setEditOpen(true)}
          />
        ) : null
      }
      contentClassName="gap-1.5"
    >
      {row("Claim type", claimTypeLabel(claim.claim_type))}
      {row("Incident", formatIncidentWhen(claim.incident_date) || BLANK)}
      {claim.full_address ? row("Location", claim.full_address) : null}
      {claim.incident?.load_number ? row("Load", claim.incident.load_number) : null}
      {row("Truck and trailer", truckTrailer || BLANK)}
      {row("Owner", claim.owner?.full_name ?? BLANK)}
      {claim.lawsuit_filed_at ? row("Lawsuit filed", formatLongDate(claim.lawsuit_filed_at)) : null}
      {claim.suit_deadline ? row("Suit deadline", formatLongDate(claim.suit_deadline)) : null}
      {claim.tags && claim.tags.length > 0
        ? row(
            "Tags",
            <span className="flex flex-wrap gap-1">
              {claim.tags.map((tag) => (
                <OutlineStatusBadge
                  key={tag.uuid}
                  label={tag.name}
                  wide
                  className="rounded-md text-label-secondary"
                />
              ))}
            </span>,
          )
        : null}
      {row(
        "Incident file",
        fileUuid ? (
          <ScopedLink href={fileHref(fileUuid, from)} className="text-primary underline">
            Open the file
          </ScopedLink>
        ) : (
          BLANK
        ),
      )}
      {claim.description ? (
        <p className="text-sm/5 font-medium whitespace-pre-line text-label-secondary">
          {claim.description}
        </p>
      ) : null}
      {claim.handling_note ? (
        <p className="rounded-xl border border-accent-orange/40 bg-accent-orange/10 px-3 py-2 text-sm/5 font-medium text-accent-orange">
          {claim.handling_note}
        </p>
      ) : null}
      <DetailsDialog claim={claim} open={editOpen} focus={editFocus} onOpenChange={setEditOpen} />
    </DetailSideCard>
  );
}

const fileHref = (fileUuid: string, from: string | null) =>
  `/safety/incident-files/${fileUuid}${from ? `?from=${encodeURIComponent(from)}` : ""}`;

/** A rail row with no value — the frame's "--". */
const BLANK = "--";

/** `ClaimUpdate.claim_type`'s kinds, as the create form names them. */
const TYPE_OPTIONS = [
  { value: "auto_liability", label: "Auto liability" },
  { value: "physical_damage", label: "Physical damage" },
  { value: "cargo", label: "Cargo loss or damage" },
  { value: "driver_injury", label: "Driver injury" },
];

/** `ClaimUpdate.direction`, as the create form names it. */
const DIRECTION_OPTIONS = [
  { value: "against_us", label: "Claimed against us" },
  { value: "recovery", label: "We’re recovering" },
  { value: "own", label: "Our own loss" },
];

const detailsSchema = z.object({
  // Pickers hold a uuid, "" when empty (the `EditEntityField` convention).
  firstDriver: z.string(),
  secondDriver: z.string(),
  truck: z.string(),
  trailer: z.string(),
  load: z.string(),
  incidentDate: z.string().min(1, "Enter the incident date."),
  incidentTime: z.string(),
  claimType: z.string(),
  direction: z.string(),
  title: z.string(),
  address: z.string(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  owner: z.string(),
  lawsuitOn: z.string(),
  suitDeadline: z.string(),
  description: z.string(),
  note: z.string(),
});
type DetailsValues = z.infer<typeof detailsSchema>;

const valuesOf = (claim: ClaimDetailRead): DetailsValues => {
  const incident = splitIncidentMoment(claim.incident_date);
  return {
    firstDriver: claim.first_driver?.uuid ?? "",
    secondDriver: claim.second_driver?.uuid ?? "",
    truck: claim.truck?.uuid ?? "",
    trailer: claim.trailer?.uuid ?? "",
    load: claimLoad(claim)?.uuid ?? "",
    incidentDate: incident.date,
    incidentTime: incident.time,
    claimType: claim.claim_type ?? "",
    direction: claim.direction ?? "",
    title: claim.title ?? "",
    address: claim.full_address ?? "",
    lat: claim.lat ?? null,
    lng: claim.lng ?? null,
    owner: claim.owner?.uuid ?? "",
    lawsuitOn: timestampToDay(claim.lawsuit_filed_at),
    suitDeadline: claim.suit_deadline ?? "",
    description: claim.description ?? "",
    note: claim.handling_note ?? "",
  };
};

/** Only what changed goes in the PATCH; an emptied field is sent as null. */
const toUpdate = (claim: ClaimDetailRead, values: DetailsValues): ClaimUpdate => {
  const before = valuesOf(claim);
  const body: ClaimUpdate = {};
  const ref = (key: "firstDriver" | "secondDriver" | "truck" | "trailer" | "load") =>
    values[key] !== before[key] ? values[key] || null : undefined;
  const refs = {
    first_driver_uuid: ref("firstDriver"),
    second_driver_uuid: ref("secondDriver"),
    truck_uuid: ref("truck"),
    trailer_uuid: ref("trailer"),
    load_uuid: ref("load"),
  };
  for (const [key, value] of Object.entries(refs))
    if (value !== undefined) body[key as keyof typeof refs] = value;

  // A date-only incident stays a date unless the day or time is changed.
  if (values.incidentDate !== before.incidentDate || values.incidentTime !== before.incidentTime)
    body.incident_date = incidentMoment(values.incidentDate, values.incidentTime);
  // Only an empty kind can be set; a set one never changes.
  if (!claim.claim_type && values.claimType)
    body.claim_type = values.claimType as ClaimUpdateClaimType;
  if (values.direction && values.direction !== before.direction)
    body.direction = values.direction as ClaimUpdateDirection;
  if (values.title.trim() !== before.title) body.title = values.title.trim() || null;
  if (values.address !== before.address || values.lat !== before.lat || values.lng !== before.lng) {
    body.full_address = values.address || null;
    body.lat = values.address ? values.lat : null;
    body.lng = values.address ? values.lng : null;
  }

  if (values.owner && values.owner !== before.owner) body.owner_user_uuid = values.owner;
  if (values.lawsuitOn !== before.lawsuitOn)
    body.lawsuit_filed_at = values.lawsuitOn ? dayToTimestamp(values.lawsuitOn) : null;
  if (values.suitDeadline !== before.suitDeadline) body.suit_deadline = values.suitDeadline || null;
  if (values.description.trim() !== before.description)
    body.description = values.description.trim() || null;
  if (values.note.trim() !== before.note) body.handling_note = values.note.trim() || null;
  return body;
};

/**
 * The Details dialog: the claim's own fields — Drivers & equipment (both
 * drivers, truck, trailer, load), the Incident (day, time, kind, direction,
 * title, location) and the handling (owner, lawsuit, suit deadline, the
 * matter's text, the handling note). `PATCH /claims/{uuid}` with what
 * changed; the detail is refetched after (the PATCH returns the list row).
 */
function DetailsDialog({
  claim,
  open,
  focus,
  onOpenChange,
}: {
  claim: ClaimDetailRead;
  open: boolean;
  focus: DetailsDialogFocus;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const [error, setError] = useState<string | null>(null);
  // A lawsuit turns the incident file's legal hold on.
  const patch = usePatchClaim(claim.uuid, ["incident_files", "legal_hold"]);
  const unitsRef = useRef<HTMLElement>(null);

  const form = useForm<DetailsValues>({
    resolver: zodResolver(detailsSchema),
    defaultValues: valuesOf(claim),
  });
  const lawsuitOn = form.watch("lawsuitOn");
  const claimType = form.watch("claimType");

  // Filled once per opening — a refetch while it's open must not wipe the edits.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(valuesOf(claim));
      setError(null);
    }
    wasOpen.current = open;
  }, [open, claim, form]);

  // "Link them" opens the dialog at Drivers & equipment.
  useEffect(() => {
    if (!open || focus !== "units") return;
    const frame = requestAnimationFrame(() =>
      unitsRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [open, focus]);

  const companyUuid = claim.company?.uuid;
  const scoped = companyUuid ? { companyUuid } : undefined;
  // A claim records the unit that was involved — one out with a driver is the normal case.
  const unitParams = { ...scoped, allowUnavailable: true };
  const load = claimLoad(claim);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void form.handleSubmit((values) => {
      const body = toUpdate(claim, values);
      if (Object.keys(body).length === 0) {
        onOpenChange(false);
        return;
      }
      const lawsuitAdded = Boolean(body.lawsuit_filed_at) && !claim.lawsuit_filed_at;
      patch.mutate(body, {
        onSuccess: () => {
          showSuccessToast("Details saved");
          if (lawsuitAdded) {
            showInfoToast(
              "A recorded lawsuit turns the legal hold on: nothing about this claim can be deleted until it's released.",
            );
          }
          onOpenChange(false);
        },
        onError: (e) => reportWriteError(e, "Couldn't save the details", setError),
      });
    })(event);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!patch.isPending) onOpenChange(next);
      }}
      title="Details"
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          isPending={patch.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
          <FieldGroup title="Drivers & equipment" groupRef={unitsRef}>
            <Row>
              <EditEntityField
                control={form.control}
                name="firstDriver"
                label="First driver"
                entityType="driver"
                params={scoped}
                selectedLabel={claim.first_driver?.full_name}
              />
              <EditEntityField
                control={form.control}
                name="secondDriver"
                label="Second driver"
                entityType="driver"
                params={scoped}
                selectedLabel={claim.second_driver?.full_name}
              />
            </Row>
            <DriverUnitsOffer claim={claim} control={form.control} setValue={form.setValue}>
              {(picked) => (
                <Row>
                  <EditEntityField
                    control={form.control}
                    name="truck"
                    label="Truck"
                    entityType="truck"
                    params={unitParams}
                    selectedLabel={picked.truck ?? claim.truck?.truck_number}
                  />
                  <EditEntityField
                    control={form.control}
                    name="trailer"
                    label="Trailer"
                    entityType="trailer"
                    params={unitParams}
                    selectedLabel={picked.trailer ?? claim.trailer?.trailer_number}
                  />
                </Row>
              )}
            </DriverUnitsOffer>
            <EditEntityField
              control={form.control}
              name="load"
              label="Load"
              entityType="load"
              params={scoped}
              selectedLabel={load?.label || null}
            />
          </FieldGroup>

          <FieldGroup title="Incident">
            <Row>
              <EditDateField
                control={form.control}
                name="incidentDate"
                label="Incident date"
                required
              />
              {/* Optional: without it the claim keeps the day alone. */}
              <EditTimeField control={form.control} name="incidentTime" label="Incident time" />
            </Row>
            <Row>
              <EditSelectField
                control={form.control}
                name="claimType"
                label="Type"
                options={
                  claim.claim_type && !TYPE_OPTIONS.some((o) => o.value === claim.claim_type)
                    ? [
                        ...TYPE_OPTIONS,
                        { value: claim.claim_type, label: claimTypeLabel(claim.claim_type) },
                      ]
                    : TYPE_OPTIONS
                }
                disabled={Boolean(claim.claim_type)}
              />
              <EditSelectField
                control={form.control}
                name="direction"
                label="Direction"
                options={DIRECTION_OPTIONS}
              />
            </Row>
            {claim.claim_type ? (
              <Hint>The kind can’t be changed once it’s set.</Hint>
            ) : (
              <Hint>
                {claimType
                  ? "The kind picks the claim’s stages and can’t be changed once saved."
                  : "Pick the kind: it picks the claim’s stages and can’t be changed once saved."}
              </Hint>
            )}
            <EditTextField control={form.control} name="title" label="Title" />
            <LocationField control={form.control} setValue={form.setValue} />
          </FieldGroup>

          <FieldGroup title="Handling">
            <EditEntityField
              control={form.control}
              name="owner"
              label="Owner"
              entityType="user"
              params={scoped}
              // The owner may not resolve under the current selection: the
              // claim's own name keeps the field from reading empty.
              selectedLabel={claim.owner?.full_name}
            />
            <EditDateField
              control={form.control}
              name="lawsuitOn"
              label="Lawsuit filed on"
              max={todayIso()}
            />
            {lawsuitOn && !claim.lawsuit_filed_at ? (
              <p className="text-[13px] text-accent-orange">
                Recording a lawsuit turns the incident file’s legal hold on.
              </p>
            ) : null}
            <EditDateField
              control={form.control}
              name="suitDeadline"
              label="Suit deadline (from counsel)"
            />
            <EditTextareaField
              control={form.control}
              name="description"
              label="What happened (the matter card’s text)"
              className="h-20"
            />
            <EditTextareaField
              control={form.control}
              name="note"
              label="Handling note"
              className="h-16"
            />
          </FieldGroup>
          <FormErrors errors={[error]} />
        </form>
      </Form>
    </FormModal>
  );
}

/** A group heading with a hairline, like the create form's. */
function FieldGroup({
  title,
  children,
  groupRef,
}: {
  title: string;
  children: ReactNode;
  groupRef?: React.Ref<HTMLElement>;
}) {
  return (
    <section ref={groupRef} className="flex w-full scroll-mt-2 flex-col gap-2">
      <div className="flex items-center gap-3">
        <h3 className="shrink-0 text-base/5 font-semibold text-label">{title}</h3>
        <span className="h-px min-w-0 flex-1 bg-line" />
      </div>
      <div className="flex w-full flex-col gap-2">{children}</div>
    </section>
  );
}

/** Two fields on one row (a single column on a phone). */
function Row({ children }: { children: ReactNode }) {
  return <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">{children}</div>;
}

/** A muted line under a field. */
function Hint({ children }: { children: ReactNode }) {
  return <p className="text-[13px]/5 font-medium text-label-secondary">{children}</p>;
}

/**
 * When the first driver changes, their truck and trailer on the incident day:
 * an empty truck or trailer is filled in, a different one gets a hint with
 * "Use it". `children` gets the labels of the units it filled, for the
 * pickers' `selectedLabel`.
 */
function DriverUnitsOffer({
  claim,
  control,
  setValue,
  children,
}: {
  claim: ClaimDetailRead;
  control: Control<DetailsValues>;
  setValue: UseFormSetValue<DetailsValues>;
  children: (picked: { truck?: string; trailer?: string }) => ReactNode;
}) {
  const [driver, day, truck, trailer] = useWatch({
    control,
    name: ["firstDriver", "incidentDate", "truck", "trailer"],
  });
  // Offered only once the driver is changed here, not for the claim's own driver.
  const changed = Boolean(driver) && driver !== (claim.first_driver?.uuid ?? "");
  const suggestion = useDriverUnits(claim.uuid, changed ? driver : null, day);
  const [picked, setPicked] = useState<{ truck?: string; trailer?: string }>({});
  const filledFor = useRef<string | null>(null);

  const use = (unit: "truck" | "trailer", value: SuggestedUnit | null) => {
    if (!value) return;
    setValue(unit, value.uuid, { shouldDirty: true });
    setPicked((state) => ({ ...state, [unit]: value.number }));
  };

  useEffect(() => {
    if (!suggestion || !changed || filledFor.current === `${driver}:${day}`) return;
    filledFor.current = `${driver}:${day}`;
    if (!truck) use("truck", suggestion.truck);
    if (!trailer) use("trailer", suggestion.trailer);
    // Filled once per driver and day; later edits to the units are the user's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestion, changed, driver, day]);

  const offer = changed ? unitsToOffer(suggestion, { truck, trailer }) : null;

  return (
    <>
      {children(picked)}
      {suggestion && offer ? (
        <DriverUnitsHint
          text={driverUnitsSentence(suggestion, offer, day)}
          actionLabel={offer.truck && offer.trailer ? "Use them" : "Use it"}
          onAction={() => {
            use("truck", offer.truck);
            use("trailer", offer.trailer);
          }}
        />
      ) : null}
    </>
  );
}

/**
 * Where the incident happened — the create form's address picker; it writes
 * `lat` / `lng` with the label, since the backend keeps a location only with
 * coordinates.
 */
function LocationField({
  control,
  setValue,
}: {
  control: Control<DetailsValues>;
  setValue: UseFormSetValue<DetailsValues>;
}) {
  return (
    <FormField
      control={control}
      name="address"
      render={({ field }) => (
        <FormItem className="group relative min-w-0 flex-1">
          <FloatingLabel floated={Boolean(field.value)}>Location</FloatingLabel>
          {/* Google's suggestion list (`.pac-container`) is appended to <body>,
              outside the dialog, where Radix turns pointer events off — without
              this the suggestions show but can't be clicked. */}
          <style>{".pac-container{pointer-events:auto}"}</style>
          <FormControl>
            <APIProvider apiKey={env.googleMapsApiKey ?? ""}>
              <PlacesAutocomplete
                value={field.value ?? ""}
                placeholder=""
                className={cn(
                  floatingFieldInputClassName,
                  field.value && floatingFieldFloatedPadding,
                )}
                onSelect={({ lat, lng, label }) => {
                  setValue("lat", lat, { shouldDirty: true });
                  setValue("lng", lng, { shouldDirty: true });
                  field.onChange(label);
                }}
                onClear={() => {
                  setValue("lat", null, { shouldDirty: true });
                  setValue("lng", null, { shouldDirty: true });
                  field.onChange("");
                }}
              />
            </APIProvider>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
