"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { findActiveConnection, useConnectionsQuery } from "@/entities/connections";
import { useSelectedCompanies } from "@/entities/user";
import { useSingleCompanyId } from "@/shared/tenancy";
import {
  FUEL_CARD_NETWORK_LABELS,
  FUEL_CARD_NETWORK_VALUES,
  FuelCardVisual,
} from "@/entities/fuel";
import type {
  FuelCardCreate,
  FuelCardImportRequest,
  FuelCardNetwork,
  FuelCardProvisionRequest,
  FuelCardRead,
  FuelCardStatus,
  FuelCardUpdate,
  RemoteCardRead,
} from "@/shared/api/generated/models";
import { getApiErrorMessage, getDuplicateNumberError, getErrorMessage } from "@/shared/lib/errors";

import { describeIssuingAccount } from "../model/issuing-account";
import { cn } from "@/shared/lib/cn";
import {
  ConfirmDialog,
  showErrorToast,
  showSuccessToast,
  EntitySelect,
  FloatingLabel,
  isoToMonthYear,
  MonthYearField,
  SegmentedControl,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";

import {
  useCreateFuelCardMutation,
  useImportFuelCardsMutation,
  useProvisionFuelCardMutation,
  useUpdateFuelCardMutation,
} from "../hooks/use-fuel-card-mutations";
import { useRemoteFuelCardsQuery } from "../hooks/use-remote-fuel-cards-query";
import { FUEL_CARD_STATUS_LABELS, FUEL_CARD_STATUS_VALUES } from "../model/labels";
import { RemoteCardPicker } from "./remote-card-picker";

const holderValues = ["none", "driver", "truck"] as const;

/** Digits-only field, capped at the 16 the card visual lays out (backend allows 32). */
const MAX_CARD_NUMBER_LENGTH = 16;

const provisionDataFieldSchema = z.object({
  field_name: z.string(),
  field_value: z.string(),
});

const fuelCardFormSchema = z
  .object({
    // Required only off-network (see superRefine) — a provisioned card gets its
    // number minted by the provider, so this field doesn't apply to it.
    card_number: z.string().trim().max(MAX_CARD_NUMBER_LENGTH).regex(/^\d*$/, "Digits only"),
    network: z.enum(FUEL_CARD_NETWORK_VALUES as [FuelCardNetwork, ...FuelCardNetwork[]]),
    /** Edit-only — the create endpoint always opens a card as `active`. */
    status: z.enum(FUEL_CARD_STATUS_VALUES as [FuelCardStatus, ...FuelCardStatus[]]),
    nickname: z.string().trim().max(100).optional(),
    billable: z.boolean(),
    auto_calculate: z.boolean(),
    assigned_to: z.enum(holderValues),
    driver_uuid: z.string().nullable(),
    truck_uuid: z.string().nullable(),
    assignment_from: z.string().nullable(),
    /** Provision-only, as the provider ids it — no catalog exists to pick from. */
    policy_id: z.string().trim().optional(),
    /** Provision-only, provider-side fields (e.g. `Truck #`); varies per account. */
    data_fields: z.array(provisionDataFieldSchema),
    /**
     * Synced outside the form (network × live connection status) rather than typed —
     * decides which branch of the refinement below applies.
     */
    is_provisionable: z.boolean(),
    /** Synced from the Create new / Link existing toggle — only meaningful when connected. */
    provision_mode: z.enum(["create", "link"]),
  })
  .superRefine((values, ctx) => {
    if (values.is_provisionable) {
      // Provisioning mints a card, so it always needs a driver to mint it
      // for. Linking an existing one is the import endpoint's own semantics —
      // a card can be linked unassigned, same as the off-network path below —
      // and the picked row itself (not a form field) is checked at submit time.
      if (values.provision_mode === "create" && !values.driver_uuid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["driver_uuid"],
          message: "Pick a driver — this network requires one to issue a card",
        });
      }
      return;
    }
    if (!values.card_number) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["card_number"],
        message: "Card number is required",
      });
    }
    if (values.assigned_to === "driver" && !values.driver_uuid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["driver_uuid"],
        message: "Pick a driver",
      });
    }
    if (values.assigned_to === "truck" && !values.truck_uuid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["truck_uuid"],
        message: "Pick a truck",
      });
    }
  });

type FuelCardFormValues = z.infer<typeof fuelCardFormSchema>;

const EMPTY_FORM: FuelCardFormValues = {
  card_number: "",
  network: "efs",
  status: "active",
  nickname: "",
  billable: true,
  auto_calculate: true,
  assigned_to: "none",
  driver_uuid: null,
  truck_uuid: null,
  assignment_from: null,
  policy_id: "",
  data_fields: [],
  is_provisionable: false,
  provision_mode: "create",
};

const toFormValues = (card: FuelCardRead): FuelCardFormValues => ({
  ...EMPTY_FORM,
  card_number: card.card_number,
  network: card.network,
  status: card.status,
  nickname: card.nickname ?? "",
  billable: card.billable,
  auto_calculate: card.auto_calculate,
});

/**
 * Holder line of the card preview. While creating, the name comes from the
 * picker's `onSelect` (`pickedHolder`) — the form itself only holds a uuid.
 */
const previewHolder = (
  values: FuelCardFormValues,
  pickedHolder: string | null,
  card?: FuelCardRead | null,
): string => {
  if (card) {
    if (card.assigned_to === "driver") return card.current_driver?.full_name ?? "Driver";
    if (card.assigned_to === "truck") return `Truck ${card.current_truck?.truck_number ?? "—"}`;
    return "Nobody yet";
  }
  if (values.assigned_to === "driver" && values.driver_uuid) return pickedHolder ?? "Driver";
  if (values.assigned_to === "truck" && values.truck_uuid) return pickedHolder ?? "Truck";
  return "Nobody yet";
};

/** 50px switch row of the Figma form (1083:64375) — label left, switch right. */
function SwitchRow({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
}) {
  return (
    <div className="flex h-[50px] flex-1 items-center justify-between rounded-xl border border-line bg-surface px-3">
      <Label htmlFor={id} className="cursor-pointer text-sm font-medium text-label">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

const footerButtonClassName =
  "h-9 w-25 rounded-xl text-sm font-medium transition-colors disabled:opacity-60";

export interface FuelCardFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Edit an existing card. Only the attributes the API lets you PATCH are
   * writable — the number/network are shown read-only, and the holder is moved
   * through assign/unassign (the detail panel), never here.
   */
  card?: FuelCardRead | null;
}

/**
 * Add / edit a fuel card (Figma 1083:63139): a live card preview over the
 * float-label form. Creating can hand the card to a driver or a truck in the
 * same call — `assignment_from` backdates the first holder window so historical
 * transactions resolve correctly.
 *
 * When the picked network has an active connection (`entities/connections`),
 * creating switches from a local-only record to provisioning: the network
 * mints the card number, so that field disappears and a driver becomes
 * mandatory. Provisioning writes to the live network and isn't retry-safe
 * there, so it goes through a confirm step instead of submitting straight away.
 */
export function FuelCardFormDialog({ open, onOpenChange, card }: FuelCardFormDialogProps) {
  const createMutation = useCreateFuelCardMutation();
  const updateMutation = useUpdateFuelCardMutation();
  const provisionMutation = useProvisionFuelCardMutation();
  const importMutation = useImportFuelCardsMutation();
  const { data: connectionsData } = useConnectionsQuery();
  const isEdit = Boolean(card);
  // Whose provider account issues / lists cards: the one selected company's
  // own connection (else the organization's); several / all → the
  // organization's. Named in the request and in the confirm step, because a
  // card minted on the wrong account lands in the wrong provider portal.
  const singleCompanyId = useSingleCompanyId();
  const selectedCompanies = useSelectedCompanies();
  const accountCompany = singleCompanyId
    ? {
        uuid: singleCompanyId,
        name: selectedCompanies.find((c) => c.uuid === singleCompanyId)?.name ?? null,
      }
    : null;

  // Label of the picked driver/truck — the form stores only its uuid, and the
  // card preview needs the name.
  const [pickedHolder, setPickedHolder] = useState<string | null>(null);

  const [confirmProvisionOpen, setConfirmProvisionOpen] = useState(false);
  const [pendingProvisionPayload, setPendingProvisionPayload] =
    useState<FuelCardProvisionRequest | null>(null);
  const [provisionError, setProvisionError] = useState<string | null>(null);

  // Only meaningful once the network resolves as connected — "Create new"
  // (provision) vs "Link existing" (import a card the provider already has).
  const [connectedMode, setConnectedMode] = useState<"create" | "link">("create");
  const [pickedRemoteCard, setPickedRemoteCard] = useState<RemoteCardRead | null>(null);

  const form = useForm<FuelCardFormValues>({
    resolver: zodResolver(fuelCardFormSchema),
    defaultValues: EMPTY_FORM,
  });

  const {
    fields: dataFieldRows,
    append: appendDataField,
    remove: removeDataField,
  } = useFieldArray({
    control: form.control,
    name: "data_fields",
  });

  // Reseed whenever the dialog opens — either blank (create) or from the row
  // being edited, so reopening never carries the previous card's values.
  useEffect(() => {
    if (!open) return;
    setPickedHolder(null);
    setConnectedMode("create");
    setPickedRemoteCard(null);
    form.reset(card ? toFormValues(card) : EMPTY_FORM);
  }, [open, card, form]);

  const values = form.watch();
  const assignedTo = values.assigned_to;

  // The roster is network-specific — switching networks invalidates whatever
  // was picked, and defaults back to "Create new" so a stale "Link" pick from
  // a different network can't silently carry over.
  useEffect(() => {
    setConnectedMode("create");
    setPickedRemoteCard(null);
  }, [values.network]);

  // Provisioning only applies to a brand-new card on a network we actually
  // hold a live connection to — editing always PATCHes the existing local
  // record regardless of how it was first created.
  const activeConnection = isEdit
    ? undefined
    : findActiveConnection(connectionsData?.items, values.network);
  const isProvisionable = Boolean(activeConnection);

  // Keep the hidden `is_provisionable`/`provision_mode` fields (read by the zod
  // refinement) and the holder selector in sync with connection status —
  // switching onto a connected network forces "driver" (neither provisioning
  // nor linking offers "hand to a truck") and clears the now-unused card number.
  useEffect(() => {
    form.setValue("is_provisionable", isProvisionable, { shouldValidate: false });
    form.setValue("provision_mode", connectedMode, { shouldValidate: false });
    if (isProvisionable) {
      // Forced even in "link" mode where a driver is optional: this only
      // decides how the preview reads `driver_uuid`, which stays correct
      // (falls through to "Nobody yet") whether or not one gets picked.
      if (form.getValues("assigned_to") !== "driver") {
        form.setValue("assigned_to", "driver", { shouldValidate: false });
        form.setValue("truck_uuid", null, { shouldValidate: false });
      }
      if (form.getValues("card_number")) {
        form.setValue("card_number", "", { shouldValidate: false });
      }
    }
  }, [isProvisionable, connectedMode, form]);

  // Fetches only while the picker is actually open — no point hitting the
  // provider on every network keystroke before the operator picks "Link".
  const {
    rows: remoteCards,
    isLoading: isLoadingRemote,
    fetchNextPage: fetchNextRemotePage,
    hasNextPage: hasNextRemotePage,
    isFetchingNextPage: isFetchingNextRemotePage,
  } = useRemoteFuelCardsQuery(values.network, isProvisionable && connectedMode === "link");

  const isPending = isEdit
    ? updateMutation.isPending
    : createMutation.isPending || provisionMutation.isPending || importMutation.isPending;

  const onSubmit = (submitted: FuelCardFormValues) => {
    if (card) {
      const patch: FuelCardUpdate = {
        nickname: submitted.nickname?.trim() ? submitted.nickname.trim() : null,
        status: submitted.status,
        billable: submitted.billable,
        auto_calculate: submitted.auto_calculate,
      };
      updateMutation.mutate(
        { cardUuid: card.uuid, data: patch },
        {
          onSuccess: () => {
            toast.success("Fuel card updated");
            onOpenChange(false);
          },
          onError: (error) =>
            showErrorToast(getApiErrorMessage(error, "Failed to update the fuel card")),
        },
      );
      return;
    }

    if (isProvisionable && connectedMode === "link") {
      if (!pickedRemoteCard) {
        showErrorToast("Pick a card from the network first");
        return;
      }
      const networkLabel = FUEL_CARD_NETWORK_LABELS[submitted.network] ?? submitted.network;
      const payload: FuelCardImportRequest = {
        network: submitted.network,
        cards: [
          {
            card_number: pickedRemoteCard.card_number,
            driver_uuid: submitted.driver_uuid || null,
            assignment_from: submitted.assignment_from || null,
            nickname: submitted.nickname?.trim() ? submitted.nickname.trim() : null,
          },
        ],
        billable: submitted.billable,
        auto_calculate: submitted.auto_calculate,
      };
      // No confirm gate here — unlike provision, import is idempotent on the
      // provider's own numbers, so a duplicate submit is skipped, not doubled.
      importMutation.mutate(payload, {
        onSuccess: (result) => {
          // A card that already existed here but was unassigned still counts
          // as success — `assigned` covers it separately from `created`
          // (docstring: "a newly-supplied driver_uuid is still applied if the
          // card was unassigned"), so it must be checked before the
          // already-linked fallback, not after.
          if (result.created > 0 || (result.assigned ?? 0) > 0) {
            showSuccessToast(`Card linked from ${networkLabel}`);
          } else if (result.skipped > 0) {
            showErrorToast("This card was already linked here");
          } else {
            showErrorToast(result.errors?.[0] ?? "Could not link this card");
          }
          form.reset(EMPTY_FORM);
          onOpenChange(false);
        },
        onError: (error) => showErrorToast(getApiErrorMessage(error, "Could not link this card")),
      });
      return;
    }

    if (isProvisionable) {
      // superRefine already guarantees this — narrows the type here too.
      if (!submitted.driver_uuid) return;
      const payload: FuelCardProvisionRequest = {
        network: submitted.network,
        driver_uuid: submitted.driver_uuid,
        data_fields: submitted.data_fields
          .filter((row) => row.field_name.trim() && row.field_value.trim())
          .map((row) => ({
            field_name: row.field_name.trim(),
            field_value: row.field_value.trim(),
          })),
        policy_id: submitted.policy_id?.trim() ? submitted.policy_id.trim() : null,
        assignment_from: submitted.assignment_from || null,
        nickname: submitted.nickname?.trim() ? submitted.nickname.trim() : null,
        billable: submitted.billable,
        auto_calculate: submitted.auto_calculate,
        ...(singleCompanyId ? { company_uuid: singleCompanyId } : {}),
      };
      setPendingProvisionPayload(payload);
      setConfirmProvisionOpen(true);
      return;
    }

    const payload: FuelCardCreate = {
      card_number: submitted.card_number,
      network: submitted.network,
      nickname: submitted.nickname?.trim() ? submitted.nickname.trim() : null,
      billable: submitted.billable,
      auto_calculate: submitted.auto_calculate,
      assigned_to: submitted.assigned_to === "none" ? null : submitted.assigned_to,
      driver_uuid: submitted.assigned_to === "driver" ? submitted.driver_uuid : null,
      truck_uuid: submitted.assigned_to === "truck" ? submitted.truck_uuid : null,
      assignment_from:
        submitted.assigned_to !== "none" && submitted.assignment_from
          ? submitted.assignment_from
          : null,
    };
    createMutation.mutate(payload, {
      onSuccess: () => {
        toast.success("Fuel card added");
        form.reset(EMPTY_FORM);
        onOpenChange(false);
      },
      onError: (error) => {
        // Card numbers are unique across the organization: one another
        // company already carries is a structured 409 on the field.
        const duplicate = getDuplicateNumberError(error);
        if (duplicate?.field === "card_number") {
          form.setError("card_number", { message: duplicate.message });
          return;
        }
        showErrorToast(getApiErrorMessage(error, "Failed to add the fuel card"));
      },
    });
  };

  const handleConfirmProvision = () => {
    if (!pendingProvisionPayload) return;
    const networkLabel =
      FUEL_CARD_NETWORK_LABELS[pendingProvisionPayload.network] ?? pendingProvisionPayload.network;
    setProvisionError(null);
    provisionMutation.mutate(pendingProvisionPayload, {
      onSuccess: (result) => {
        if (result.policy_assigned === false) {
          showErrorToast(
            `Card issued on ${networkLabel}, but the policy failed: ${result.policy_error ?? "unknown error"}`,
          );
        } else {
          showSuccessToast(`Fuel card issued on ${networkLabel}`);
        }
        setConfirmProvisionOpen(false);
        setPendingProvisionPayload(null);
        setProvisionError(null);
        form.reset(EMPTY_FORM);
        onOpenChange(false);
      },
      // Stays open on error instead of dumping the operator back onto an
      // armed form: provisioning has no idempotency key on the provider
      // side, and the card may already have been minted even though this
      // call failed, so "just submit again" is exactly the wrong affordance.
      onError: (error) => setProvisionError(getErrorMessage(error)),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="max-h-[90vh] gap-0 overflow-y-auto rounded-3xl p-0 sm:max-w-[880px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            {isEdit ? "Edit card" : "Add card"}
          </DialogTitle>
          <DialogClose className="cursor-pointer text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        <div className="flex flex-col gap-3 border-b border-line p-4">
          {/* Previews the card that's about to be minted — wrong metaphor
              once you're linking one that already exists (card_number stays
              cleared the whole time, so it'd just show a blank template). */}
          {connectedMode === "link" ? null : (
            <div className="flex w-full items-center justify-center rounded-3xl border-2 border-dashed border-line bg-surface-card py-14">
              <FuelCardVisual
                network={values.network}
                // Editing can move the card through its lifecycle — the
                // preview recolours with the picked status.
                status={values.status}
                cardNumber={values.card_number}
                nickname={values.nickname}
                holder={previewHolder(values, pickedHolder, card)}
                holderSince={
                  values.assigned_to === "none" ? null : isoToMonthYear(values.assignment_from)
                }
              />
            </div>
          )}

          {!isEdit && isProvisionable ? (
            <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface-secondary px-3 py-2">
              <p className="text-sm text-label-secondary">
                {FUEL_CARD_NETWORK_LABELS[values.network] ?? values.network} is connected — issue a
                new card on the network, or link one that&apos;s already there.
              </p>
              <SegmentedControl
                size="sm"
                className="self-start"
                value={connectedMode}
                onValueChange={(next) => {
                  setConnectedMode(next);
                  // A driver picked via the roster match (link) or the
                  // EntitySelect (create) means something different in the
                  // other mode — drop it rather than silently minting or
                  // linking for whoever was picked under the old mode.
                  setPickedRemoteCard(null);
                  setPickedHolder(null);
                  form.setValue("driver_uuid", null);
                }}
                ariaLabel="Issue a new card or link an existing one"
                options={[
                  { value: "create", label: "Create new" },
                  { value: "link", label: "Link existing" },
                ]}
              />
            </div>
          ) : null}

          <Form {...form}>
            <form
              id="fuel-card-form"
              onSubmit={form.handleSubmit(onSubmit)}
              className="flex flex-col gap-2"
              noValidate
            >
              <div className="flex gap-2">
                {!isProvisionable ? (
                  <FormField
                    control={form.control}
                    name="card_number"
                    render={({ field }) => (
                      <FormItem className="group relative flex-1">
                        <FloatingLabel floated={Boolean(field.value)}>Card number</FloatingLabel>
                        <FormControl>
                          {/* Immutable after creation — the number identifies the
                                  physical card the provider reports transactions for.
                                  Digits only: anything else (typed or pasted) is
                                  dropped before it reaches the field. */}
                          <Input
                            autoComplete="off"
                            inputMode="numeric"
                            maxLength={MAX_CARD_NUMBER_LENGTH}
                            disabled={isEdit}
                            className={floatingFieldInputClassName}
                            {...field}
                            onChange={(event) =>
                              field.onChange(
                                event.target.value
                                  .replace(/\D/g, "")
                                  .slice(0, MAX_CARD_NUMBER_LENGTH),
                              )
                            }
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}
                <FormField
                  control={form.control}
                  name="network"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                        Network
                      </FloatingLabel>
                      <Select value={field.value} onValueChange={field.onChange} disabled={isEdit}>
                        <FormControl>
                          <SelectTrigger
                            className={cn(
                              floatingFieldSelectClassName,
                              floatingFieldFloatedPadding,
                            )}
                          >
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {FUEL_CARD_NETWORK_VALUES.map((network) => (
                            <SelectItem key={network} value={network}>
                              {FUEL_CARD_NETWORK_LABELS[network]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex gap-2">
                <FormField
                  control={form.control}
                  name="nickname"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated={Boolean(field.value)}>Nickname</FloatingLabel>
                      <FormControl>
                        <Input className={floatingFieldInputClassName} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {/* Lifecycle status is a PATCH-only attribute — a new card
                        always starts active. */}
                {isEdit ? (
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem className="group relative flex-1">
                        <FloatingLabel floated floatOnFocus={false}>
                          Status
                        </FloatingLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger
                              className={cn(
                                floatingFieldSelectClassName,
                                floatingFieldFloatedPadding,
                              )}
                            >
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {FUEL_CARD_STATUS_VALUES.map((status) => (
                              <SelectItem key={status} value={status}>
                                {FUEL_CARD_STATUS_LABELS[status]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}
              </div>

              <div className="flex gap-2">
                <FormField
                  control={form.control}
                  name="billable"
                  render={({ field }) => (
                    <FormItem className="flex-1 space-y-0">
                      <SwitchRow
                        id="fuel-card-billable"
                        label="Charge purchases to the driver"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="auto_calculate"
                  render={({ field }) => (
                    <FormItem className="flex-1 space-y-0">
                      <SwitchRow
                        id="fuel-card-auto-calculate"
                        label="Auto-calculate on payroll"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormItem>
                  )}
                />
              </div>

              {!isEdit && isProvisionable && connectedMode === "link" ? (
                <RemoteCardPicker
                  rows={remoteCards}
                  isLoading={isLoadingRemote}
                  pickedCardNumber={pickedRemoteCard?.card_number ?? null}
                  onPick={(row) => {
                    setPickedRemoteCard(row);
                    form.setValue("driver_uuid", row.matched_driver?.uuid ?? null);
                    setPickedHolder(row.matched_driver?.name ?? null);
                  }}
                  emptyLabel={`Nothing on ${FUEL_CARD_NETWORK_LABELS[values.network] ?? values.network} yet.`}
                  hasNextPage={hasNextRemotePage}
                  fetchNextPage={fetchNextRemotePage}
                  isFetchingNextPage={isFetchingNextRemotePage}
                />
              ) : null}

              {/* Assignment only ships with the create call — moving an
                      existing card's holder goes through assign/unassign so the
                      holder history stays contiguous (see the detail panel).
                      Provisioning/linking always hands the card to a driver
                      picker below, so this selector only matters off-network. */}
              {isEdit || isProvisionable ? null : (
                <FormField
                  control={form.control}
                  name="assigned_to"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      <FloatingLabel floated floatOnFocus={false}>
                        Hand the card to
                      </FloatingLabel>
                      <Select
                        value={field.value}
                        onValueChange={(next) => {
                          field.onChange(next);
                          // Switching the holder kind drops the picked one —
                          // uuid and name must never disagree on the card.
                          setPickedHolder(null);
                          form.setValue("driver_uuid", null);
                          form.setValue("truck_uuid", null);
                        }}
                      >
                        <FormControl>
                          <SelectTrigger
                            className={cn(
                              floatingFieldSelectClassName,
                              floatingFieldFloatedPadding,
                            )}
                          >
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">Nobody yet</SelectItem>
                          <SelectItem value="driver">Driver</SelectItem>
                          <SelectItem value="truck">Truck</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {!isEdit && (isProvisionable || assignedTo !== "none") ? (
                <div className="flex gap-2">
                  {isProvisionable || assignedTo === "driver" ? (
                    <FormField
                      control={form.control}
                      name="driver_uuid"
                      render={({ field }) => (
                        <FormItem className="group relative flex-1">
                          <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                            Driver
                          </FloatingLabel>
                          <FormControl>
                            <EntitySelect
                              entityType="driver"
                              value={field.value}
                              onChange={field.onChange}
                              onSelect={(option) => setPickedHolder(option?.label ?? null)}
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
                  ) : (
                    <FormField
                      control={form.control}
                      name="truck_uuid"
                      render={({ field }) => (
                        <FormItem className="group relative flex-1">
                          <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                            Truck
                          </FloatingLabel>
                          <FormControl>
                            <EntitySelect
                              entityType="truck"
                              // A card can go to any truck — one already carrying
                              // a driver is the normal case, not a blocked one.
                              params={{ allowUnavailable: true }}
                              value={field.value}
                              onChange={field.onChange}
                              onSelect={(option) => setPickedHolder(option?.label ?? null)}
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
                  )}
                  <FormField
                    control={form.control}
                    name="assignment_from"
                    render={({ field }) => (
                      <FormItem className="group relative flex-1">
                        <FloatingLabel floated={Boolean(field.value)}>
                          Holding it since
                        </FloatingLabel>
                        <FormControl>
                          {/* Month/year only — a card is read as 10/22, and the
                                  exact day of a handover is noise here. */}
                          <MonthYearField
                            value={field.value ?? ""}
                            onChange={(value) => field.onChange(value || null)}
                            className={cn(
                              floatingFieldInputClassName,
                              // Placeholder would collide with the resting label.
                              "placeholder:text-transparent group-focus-within:placeholder:text-label-quaternary",
                            )}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              ) : null}

              {!isEdit && isProvisionable && connectedMode === "create" ? (
                <>
                  <FormField
                    control={form.control}
                    name="policy_id"
                    render={({ field }) => (
                      <FormItem className="group relative">
                        <FloatingLabel floated={Boolean(field.value)}>
                          Fuel policy ID (optional)
                        </FloatingLabel>
                        <FormControl>
                          {/* Free text on purpose — this is the provider's own id for
                                  the policy, and there's no catalog endpoint to pick
                                  it from. Without one the card is issued but can't
                                  purchase yet. */}
                          <Input className={floatingFieldInputClassName} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-label">
                        Provider fields (optional)
                      </span>
                      <button
                        type="button"
                        onClick={() => appendDataField({ field_name: "", field_value: "" })}
                        className="flex cursor-pointer items-center gap-1 text-sm font-medium text-label-secondary hover:text-label"
                      >
                        <Plus className="size-4" />
                        Add field
                      </button>
                    </div>
                    {dataFieldRows.length === 0 ? (
                      <p className="text-sm text-label-tertiary">
                        Only needed if {FUEL_CARD_NETWORK_LABELS[values.network] ?? values.network}{" "}
                        requires extra fields on this account (e.g. a truck number).
                      </p>
                    ) : (
                      dataFieldRows.map((row, index) => (
                        <div key={row.id} className="flex items-center gap-2">
                          <Input
                            placeholder="Field name"
                            className="h-9 flex-1 rounded-[10px] border-line shadow-none"
                            {...form.register(`data_fields.${index}.field_name`)}
                          />
                          <Input
                            placeholder="Value"
                            className="h-9 flex-1 rounded-[10px] border-line shadow-none"
                            {...form.register(`data_fields.${index}.field_value`)}
                          />
                          <button
                            type="button"
                            onClick={() => removeDataField(index)}
                            aria-label="Remove field"
                            className="shrink-0 cursor-pointer text-label-tertiary hover:text-status-red"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : null}
            </form>
          </Form>
        </div>

        <div className="flex justify-end gap-2 p-4">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className={cn(
              footerButtonClassName,
              "border border-line bg-surface text-label hover:bg-surface-secondary",
            )}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="fuel-card-form"
            disabled={isPending}
            className={cn(footerButtonClassName, "bg-primary text-white hover:bg-primary/75")}
          >
            {isEdit ? (isPending ? "Saving…" : "Save") : isPending ? "Adding…" : "Add card"}
          </button>
        </div>
      </DialogContent>

      <ConfirmDialog
        open={confirmProvisionOpen}
        onOpenChange={(next) => {
          setConfirmProvisionOpen(next);
          if (!next) setProvisionError(null);
        }}
        variant="default"
        title={`Issue this card on ${
          pendingProvisionPayload
            ? (FUEL_CARD_NETWORK_LABELS[pendingProvisionPayload.network] ??
              pendingProvisionPayload.network)
            : ""
        }?`}
        description={
          <>
            This creates a live card on the network for {pickedHolder ?? "the selected driver"} —
            not just a record here. It can&apos;t be created twice, so don&apos;t resubmit if this
            seems to hang.
            {pendingProvisionPayload ? (
              <span className="mt-2 block">
                Issued on{" "}
                {describeIssuingAccount(
                  connectionsData?.items,
                  pendingProvisionPayload.network,
                  accountCompany,
                )}
                .
              </span>
            ) : null}
            {provisionError ? (
              <span className="mt-2 block font-medium text-status-red">
                Last attempt failed: {provisionError} — check the network&apos;s portal for a
                duplicate before retrying.
              </span>
            ) : null}
          </>
        }
        confirmLabel={provisionError ? "Try again" : "Issue card"}
        pendingLabel="Issuing…"
        isPending={provisionMutation.isPending}
        onConfirm={handleConfirmProvision}
      />
    </Dialog>
  );
}
