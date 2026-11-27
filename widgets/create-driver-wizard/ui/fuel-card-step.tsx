"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { z } from "zod";

import { findActiveConnection, useConnectionsQuery } from "@/entities/connections";
import { FUEL_CARD_NETWORK_LABELS, FUEL_CARD_NETWORK_VALUES } from "@/entities/fuel";
import {
  RemoteCardPicker,
  useAssignFuelCardMutation,
  useCreateFuelCardMutation,
  useImportFuelCardsMutation,
  useInfiniteFuelCardsQuery,
  useProvisionFuelCardMutation,
  useRemoteFuelCardsQuery,
} from "@/features/fuel-cards";
import type {
  FuelCardCreate,
  FuelCardImportRequest,
  FuelCardNetwork,
  FuelCardProvisionRequest,
  FuelCardRead,
  RemoteCardRead,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import {
  FloatingLabel,
  MonthYearField,
  SegmentedControl,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { ExpandableSearch } from "@/shared/ui/table-toolbar";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";

/**
 * Digits-only. Capped at the 16 the card visual lays out (the backend allows
 * 32); the floor is the 15 digits a provider card carries at minimum, so a
 * half-typed number never reaches the API. Doesn't apply once the network
 * mints the number itself (see `is_provisionable`).
 */
const MAX_CARD_NUMBER_LENGTH = 16;
const MIN_CARD_NUMBER_LENGTH = 15;

const holderValues = ["none", "driver"] as const;

const provisionDataFieldSchema = z.object({
  field_name: z.string(),
  field_value: z.string(),
});

/**
 * No holder uuid to cross-check: the only hand this step offers the card to is
 * the driver it was opened for, so `assigned_to` alone decides. Same driver
 * backs a provisioned card — there's no separate picker for it.
 */
const addCardSchema = z
  .object({
    card_number: z.string().trim().regex(/^\d*$/, "Digits only").max(MAX_CARD_NUMBER_LENGTH),
    network: z.enum(FUEL_CARD_NETWORK_VALUES as [FuelCardNetwork, ...FuelCardNetwork[]]),
    nickname: z.string().trim().max(100),
    billable: z.boolean(),
    auto_calculate: z.boolean(),
    assigned_to: z.enum(holderValues),
    /** Provision-only, as the provider ids it — no catalog exists to pick from. */
    policy_id: z.string().trim().optional(),
    /** Provision-only, provider-side fields (e.g. `Truck #`); varies per account. */
    data_fields: z.array(provisionDataFieldSchema),
    /**
     * Link-only. A linked card already has purchase history on the network —
     * a transaction resolves to whoever held the card at the time of
     * purchase, so this needs backdating to before the oldest one, or it
     * silently orphans. Provisioning skips it: a freshly minted card has no
     * history yet.
     */
    assignment_from: z.string().nullable(),
    /** Synced from connection status outside the form — see the effect below. */
    is_provisionable: z.boolean(),
  })
  .superRefine((values, ctx) => {
    // Provisioning mints its own number and always targets this step's
    // driver, so neither the number nor a holder pick has anything to check.
    if (values.is_provisionable) return;
    if (!values.card_number) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["card_number"],
        message: "Card number is required",
      });
    } else if (values.card_number.length < MIN_CARD_NUMBER_LENGTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["card_number"],
        message: `Card number must be at least ${MIN_CARD_NUMBER_LENGTH} digits`,
      });
    }
  });

type AddCardValues = z.infer<typeof addCardSchema>;

/** Radio group name — one pick across the whole card list. */
const CARD_PICK_NAME = "wizard-fuel-card-pick";

/** Who holds the card today — blank when it is sitting in the office. */
const cardHolder = (card: FuelCardRead): string => {
  if (card.assigned_to === "driver") return card.current_driver?.full_name ?? "Driver";
  if (card.assigned_to === "truck") return `Truck ${card.current_truck?.truck_number ?? "—"}`;
  return "Nobody yet";
};

/** The float-label field on the panel's white surface. */
const fieldClass = floatingFieldInputClassName;
const selectClass = floatingFieldSelectClassName;

/** 50px switch row of the Figma form — label left, switch right. */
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

/**
 * Both tabs render at most one form at a time, so they can share the id the
 * wizard's footer button submits.
 */
export const FUEL_CARD_FORM_ID = "add-driver-fuel-card";

export type FuelCardStepProps = {
  /** The driver created in step 1 — the card's default holder. */
  driverUuid: string;
  /** Shown on the holder select, so it reads as a name rather than a uuid. */
  driverName?: string;
  /** The card landed — the wizard closes the flow from here. */
  onSaved: () => void;
  /** Drives the footer's label: Finish, or Save card and Finish. */
  onDraftChange: (hasDraft: boolean) => void;
  /** Keeps the footer button disabled while the save is in flight. */
  onSavingChange: (isSaving: boolean) => void;
  /** Whether the active tab's save is permitted — the footer disables on false. */
  onCanSaveChange?: (canSave: boolean) => void;
};

/**
 * Fuel card — step 4 of the Add-driver wizard (Figma 1315:96307). Two ways to
 * put a card in the driver's hands: mint a new one, or hand over a card the
 * company already holds. Either saves on its own; the wizard's Finish just
 * closes the flow, so a driver can be set up without a card at all.
 *
 * "Mint a new one" issues on the live network when the picked network has an
 * active connection (`entities/connections`) — otherwise it falls back to a
 * local-only record, same as before. Provisioning writes to the network and
 * isn't retry-safe there, so it goes through a confirm step first.
 */
export function FuelCardStep({
  driverUuid,
  driverName,
  onSaved,
  onDraftChange,
  onSavingChange,
  onCanSaveChange,
}: FuelCardStepProps) {
  const [tab, setTab] = useState<"add" | "attach">("add");

  const createMutation = useCreateFuelCardMutation();
  const assignMutation = useAssignFuelCardMutation();
  const provisionMutation = useProvisionFuelCardMutation();
  const importMutation = useImportFuelCardsMutation();
  const { data: connectionsData } = useConnectionsQuery();

  const [confirmProvisionOpen, setConfirmProvisionOpen] = useState(false);
  const [pendingProvisionPayload, setPendingProvisionPayload] =
    useState<FuelCardProvisionRequest | null>(null);
  const [provisionError, setProvisionError] = useState<string | null>(null);

  // Only meaningful once the network resolves as connected — "Create new"
  // (provision) vs "Link existing" (a card the provider already has for
  // this driver, per the roster's own match).
  const [connectedMode, setConnectedMode] = useState<"create" | "link">("create");
  const [pickedRemoteCard, setPickedRemoteCard] = useState<RemoteCardRead | null>(null);

  const addForm = useForm<AddCardValues>({
    resolver: zodResolver(addCardSchema),
    defaultValues: {
      card_number: "",
      network: "efs",
      nickname: "",
      billable: true,
      auto_calculate: true,
      // The whole point of the step is this driver — the operator can still
      // choose to leave the card unassigned.
      assigned_to: "driver",
      policy_id: "",
      data_fields: [],
      assignment_from: null,
      is_provisionable: false,
    },
    mode: "onTouched",
    reValidateMode: "onChange",
  });

  const {
    fields: dataFieldRows,
    append: appendDataField,
    remove: removeDataField,
  } = useFieldArray({ control: addForm.control, name: "data_fields" });

  const addValues = addForm.watch();
  const activeConnection = findActiveConnection(connectionsData?.items, addValues.network);
  const isProvisionable = Boolean(activeConnection);

  // Keep the hidden `is_provisionable` field (read by the zod refinement) in
  // sync with connection status — switching onto a connected network forces
  // "driver" (provisioning has no "nobody yet" option) and clears the now-
  // unused card number.
  useEffect(() => {
    addForm.setValue("is_provisionable", isProvisionable, { shouldValidate: false });
    if (isProvisionable) {
      if (addForm.getValues("assigned_to") !== "driver") {
        addForm.setValue("assigned_to", "driver", { shouldValidate: false });
      }
      if (addForm.getValues("card_number")) {
        addForm.setValue("card_number", "", { shouldValidate: false });
      }
    }
  }, [isProvisionable, addForm]);

  // The roster is network-specific — switching networks invalidates whatever
  // was picked, and defaults back to "Create new" so a stale "Link" pick from
  // a different network can't silently carry over.
  useEffect(() => {
    setConnectedMode("create");
    setPickedRemoteCard(null);
  }, [addValues.network]);

  // Fetches only while the picker is actually open, then narrowed to rows the
  // provider itself matched to this driver — the wizard has one driver in
  // scope, so any other row on the roster isn't this step's business.
  const {
    rows: remoteCards,
    isLoading: isLoadingRemote,
    fetchNextPage: fetchNextRemotePage,
    hasNextPage: hasNextRemotePage,
    isFetchingNextPage: isFetchingNextRemotePage,
  } = useRemoteFuelCardsQuery(addValues.network, isProvisionable && connectedMode === "link");
  const driverRemoteCards = remoteCards.filter((row) => row.matched_driver?.uuid === driverUuid);

  // The filtered view is usually empty or one row, so there's rarely enough
  // to scroll and trigger the picker's own fetch-more — search the rest of
  // the roster in the background instead of leaving the operator stuck on
  // "no card found" when a match is still a page or two away.
  useEffect(() => {
    if (
      isProvisionable &&
      connectedMode === "link" &&
      driverRemoteCards.length === 0 &&
      hasNextRemotePage &&
      !isFetchingNextRemotePage
    ) {
      fetchNextRemotePage();
    }
  }, [
    isProvisionable,
    connectedMode,
    driverRemoteCards.length,
    hasNextRemotePage,
    isFetchingNextRemotePage,
    fetchNextRemotePage,
  ]);

  // The attach tab is a pick, not a form — one uuid and a search box, so it
  // carries its own state rather than a resolver.
  const [pickedCard, setPickedCard] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const { rows: cards, isLoading: isLoadingCards } = useInfiniteFuelCardsQuery({
    search: search.trim() || undefined,
    limit: 50,
  });

  /**
   * The two tabs are alternatives, not two halves of one job — switching wipes
   * whatever was half-entered so coming back never saves a stale draft.
   */
  const handleTabChange = (next: "add" | "attach") => {
    setTab(next);
    addForm.reset();
    setPickedCard(null);
    setSearch("");
    setConnectedMode("create");
    setPickedRemoteCard(null);
  };

  const handleAdd = (values: AddCardValues) => {
    if (isProvisionable && connectedMode === "link") {
      if (!pickedRemoteCard) {
        showErrorToast("Pick a card from the network first");
        return;
      }
      const networkLabel = FUEL_CARD_NETWORK_LABELS[values.network] ?? values.network;
      const payload: FuelCardImportRequest = {
        network: values.network,
        cards: [
          {
            card_number: pickedRemoteCard.card_number,
            driver_uuid: driverUuid,
            assignment_from: values.assignment_from || null,
            nickname: values.nickname.trim() ? values.nickname.trim() : null,
          },
        ],
        billable: values.billable,
        auto_calculate: values.auto_calculate,
      };
      // No confirm gate here — unlike provision, import is idempotent on the
      // provider's own numbers, so a duplicate submit is skipped, not doubled.
      importMutation.mutate(payload, {
        onSuccess: (result) => {
          // See the dialog's identical check — `assigned` (existing-but-
          // unassigned card now handed over) is success too, not a skip.
          if (result.created > 0 || (result.assigned ?? 0) > 0) {
            showSuccessToast(`Card linked from ${networkLabel}`);
          } else if (result.skipped > 0) {
            showErrorToast("This card was already linked here");
          } else {
            showErrorToast(result.errors?.[0] ?? "Could not link this card");
          }
          addForm.reset();
          onSaved();
        },
        onError: (error) => showErrorToast(getErrorMessage(error)),
      });
      return;
    }

    if (isProvisionable) {
      const payload: FuelCardProvisionRequest = {
        network: values.network,
        driver_uuid: driverUuid,
        data_fields: values.data_fields
          .filter((row) => row.field_name.trim() && row.field_value.trim())
          .map((row) => ({
            field_name: row.field_name.trim(),
            field_value: row.field_value.trim(),
          })),
        policy_id: values.policy_id?.trim() ? values.policy_id.trim() : null,
        nickname: values.nickname.trim() ? values.nickname.trim() : null,
        billable: values.billable,
        auto_calculate: values.auto_calculate,
      };
      setPendingProvisionPayload(payload);
      setConfirmProvisionOpen(true);
      return;
    }

    const payload: FuelCardCreate = {
      card_number: values.card_number,
      network: values.network,
      nickname: values.nickname.trim() ? values.nickname.trim() : null,
      billable: values.billable,
      auto_calculate: values.auto_calculate,
      assigned_to: values.assigned_to === "driver" ? "driver" : null,
      driver_uuid: values.assigned_to === "driver" ? driverUuid : null,
    };
    createMutation.mutate(payload, {
      onSuccess: () => {
        showSuccessToast("Fuel card added");
        addForm.reset();
        onSaved();
      },
      onError: (error) => showErrorToast(getErrorMessage(error)),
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
        addForm.reset();
        onSaved();
      },
      // Stays open on error instead of dumping the operator back onto an
      // armed form: provisioning has no idempotency key on the provider
      // side, and the card may already have been minted even though this
      // call failed, so "just submit again" is exactly the wrong affordance.
      onError: (error) => setProvisionError(getErrorMessage(error)),
    });
  };

  const handleAttachSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pickedCard) return;
    assignMutation.mutate(
      { cardUuid: pickedCard, data: { assigned_to: "driver", driver_uuid: driverUuid } },
      {
        onSuccess: () => {
          showSuccessToast("Card handed to the driver");
          setPickedCard(null);
          onSaved();
        },
        onError: (error) => showErrorToast(getErrorMessage(error)),
      },
    );
  };

  const isSaving =
    createMutation.isPending ||
    assignMutation.isPending ||
    provisionMutation.isPending ||
    importMutation.isPending;

  /**
   * Whether the step has something worth saving — the wizard turns its Finish
   * into "Save card and Finish" on the strength of this. `isDirty` covers the
   * add tab's own fields; picking a remote card touches no form field, so it's
   * checked separately. A pick covers the attach tab.
   */
  const hasDraft =
    tab === "add" ? addForm.formState.isDirty || Boolean(pickedRemoteCard) : Boolean(pickedCard);

  // Adding mints a card record; importing only re-assigns an existing one.
  const canCreateCard = useCan(PERMISSIONS.FUEL_CARD_CREATE);
  const canAssignCard = useCan(PERMISSIONS.FUEL_CARD_UPDATE);
  const canSave = tab === "add" ? canCreateCard : canAssignCard;

  useEffect(() => {
    onDraftChange(hasDraft);
  }, [hasDraft, onDraftChange]);

  useEffect(() => {
    onCanSaveChange?.(canSave);
  }, [canSave, onCanSaveChange]);

  useEffect(() => {
    onSavingChange(isSaving);
  }, [isSaving, onSavingChange]);

  return (
    // The panel fills the step (Figma 1315:97671) — the tab bar sits above it
    // and the form scrolls inside rather than stretching the page.
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <SegmentedControl
        size="md"
        className="shrink-0 self-start"
        value={tab}
        onValueChange={handleTabChange}
        ariaLabel="How to give the driver a card"
        options={[
          { value: "add", label: "Add card" },
          { value: "attach", label: "Import" },
        ]}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-2xl border border-line bg-surface p-3">
        {tab === "add" ? (
          <Form {...addForm}>
            <form
              id={FUEL_CARD_FORM_ID}
              onSubmit={addForm.handleSubmit(handleAdd)}
              className="flex flex-col gap-3"
              noValidate
            >
              <h2 className="text-xl leading-8 font-medium text-label">Add card</h2>

              {isProvisionable ? (
                <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface-secondary px-3 py-2">
                  <p className="text-sm text-label-secondary">
                    {FUEL_CARD_NETWORK_LABELS[addValues.network] ?? addValues.network} is connected
                    — issue a new card for {driverName || "this driver"}, or link one they already
                    have there.
                  </p>
                  <SegmentedControl
                    size="sm"
                    className="self-start"
                    value={connectedMode}
                    onValueChange={(next) => {
                      setConnectedMode(next);
                      // A row picked under the old mode is meaningless in the
                      // other one — drop it instead of leaving it stale.
                      setPickedRemoteCard(null);
                    }}
                    ariaLabel="Issue a new card or link an existing one"
                    options={[
                      { value: "create", label: "Create new" },
                      { value: "link", label: "Link existing" },
                    ]}
                  />
                </div>
              ) : null}

              {isProvisionable && connectedMode === "link" ? (
                <>
                  {/* Only cards the provider itself matched to this driver by
                      email/phone show up here — one it couldn't match can't be
                      linked from this step (no driver picker to override it,
                      since the step is scoped to the one driver being set up). */}
                  <RemoteCardPicker
                    rows={driverRemoteCards}
                    // Covers the background search too — otherwise "no card
                    // found" flashes before the auto-fetch above finishes
                    // checking the rest of the roster.
                    isLoading={
                      isLoadingRemote ||
                      (driverRemoteCards.length === 0 && isFetchingNextRemotePage)
                    }
                    pickedCardNumber={pickedRemoteCard?.card_number ?? null}
                    onPick={setPickedRemoteCard}
                    emptyLabel={`No unlinked card found on ${
                      FUEL_CARD_NETWORK_LABELS[addValues.network] ?? addValues.network
                    } for ${driverName || "this driver"}.`}
                    hasNextPage={hasNextRemotePage}
                    fetchNextPage={fetchNextRemotePage}
                    isFetchingNextPage={isFetchingNextRemotePage}
                  />
                  <FormField
                    control={addForm.control}
                    name="assignment_from"
                    render={({ field }) => (
                      <FormItem className="group relative">
                        <FloatingLabel floated={Boolean(field.value)}>
                          Holding it since
                        </FloatingLabel>
                        <FormControl>
                          {/* Backdates the link so purchases already made on
                              this card before today still resolve to this
                              driver instead of nobody. */}
                          <MonthYearField
                            value={field.value ?? ""}
                            onChange={(value) => field.onChange(value || null)}
                            className={cn(
                              fieldClass,
                              "placeholder:text-transparent group-focus-within:placeholder:text-label-quaternary",
                            )}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              ) : null}

              <div className="flex flex-col gap-2">
                {!isProvisionable ? (
                  <FormField
                    control={addForm.control}
                    name="card_number"
                    render={({ field }) => (
                      <FormItem className="group relative">
                        <FloatingLabel floated={Boolean(field.value)}>Card number</FloatingLabel>
                        <FormControl>
                          {/* Digits only: anything else (typed or pasted) is dropped
                              before it reaches the field. */}
                          <Input
                            {...field}
                            autoComplete="off"
                            inputMode="numeric"
                            maxLength={MAX_CARD_NUMBER_LENGTH}
                            className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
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
                  control={addForm.control}
                  name="network"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                        Network
                      </FloatingLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className={cn(selectClass, floatingFieldFloatedPadding)}>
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

                <FormField
                  control={addForm.control}
                  name="nickname"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      <FloatingLabel floated={Boolean(field.value)}>Nickname</FloatingLabel>
                      <FormControl>
                        <Input
                          {...field}
                          className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex flex-col gap-2 sm:flex-row">
                  <FormField
                    control={addForm.control}
                    name="billable"
                    render={({ field }) => (
                      <FormItem className="flex-1 space-y-0">
                        <SwitchRow
                          id="wizard-fuel-card-billable"
                          label="Charge purchases to the driver"
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={addForm.control}
                    name="auto_calculate"
                    render={({ field }) => (
                      <FormItem className="flex-1 space-y-0">
                        <SwitchRow
                          id="wizard-fuel-card-auto-calculate"
                          label="Auto-calculate on payroll"
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormItem>
                    )}
                  />
                </div>

                {!isProvisionable ? (
                  <FormField
                    control={addForm.control}
                    name="assigned_to"
                    render={({ field }) => (
                      <FormItem className="group relative">
                        <FloatingLabel floated floatOnFocus={false}>
                          Hand the card to
                        </FloatingLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className={cn(selectClass, floatingFieldFloatedPadding)}>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="driver">{driverName || "This driver"}</SelectItem>
                            <SelectItem value="none">Nobody yet</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}

                {isProvisionable && connectedMode === "create" ? (
                  <>
                    <FormField
                      control={addForm.control}
                      name="policy_id"
                      render={({ field }) => (
                        <FormItem className="group relative">
                          <FloatingLabel floated={Boolean(field.value)}>
                            Fuel policy ID (optional)
                          </FloatingLabel>
                          <FormControl>
                            {/* Free text on purpose — this is the provider's own id
                                for the policy, and there's no catalog endpoint to
                                pick it from. Without one the card is issued but
                                can't purchase yet. */}
                            <Input
                              {...field}
                              className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface-secondary p-3">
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
                          Only needed if{" "}
                          {FUEL_CARD_NETWORK_LABELS[addValues.network] ?? addValues.network}{" "}
                          requires extra fields on this account (e.g. a truck number).
                        </p>
                      ) : (
                        dataFieldRows.map((row, index) => (
                          <div key={row.id} className="flex items-center gap-2">
                            <Input
                              placeholder="Field name"
                              className="h-9 flex-1 rounded-[10px] border-line bg-surface shadow-none"
                              {...addForm.register(`data_fields.${index}.field_name`)}
                            />
                            <Input
                              placeholder="Value"
                              className="h-9 flex-1 rounded-[10px] border-line bg-surface shadow-none"
                              {...addForm.register(`data_fields.${index}.field_value`)}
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
              </div>
            </form>
          </Form>
        ) : (
          <form
            id={FUEL_CARD_FORM_ID}
            onSubmit={handleAttachSubmit}
            className="flex min-h-0 flex-1 flex-col gap-3"
            noValidate
          >
            <div className="flex shrink-0 items-center justify-between gap-3">
              <h2 className="text-xl leading-8 font-medium text-label">Import</h2>
              <ExpandableSearch
                alwaysOpen
                placeholder="Search cards…"
                value={search}
                onChange={setSearch}
                className="h-9 w-60 rounded-[10px] border-line shadow-none"
              />
            </div>

            {/* One card gets handed over, so the boxes are radios wearing the
                design's checkbox shape. The table claims only the rows it has —
                the panel around it is what stretches. */}
            <div
              role="radiogroup"
              aria-label="Card to hand over"
              className="flex shrink-0 flex-col overflow-hidden rounded-xl border border-line"
            >
              <div className="grid grid-cols-[44px_1fr_1fr_1.75fr] border-b border-line bg-surface-secondary text-sm font-semibold text-label-tertiary">
                <span aria-hidden />
                <span className="px-3 py-3">Card number</span>
                <span className="px-3 py-3">Nickname</span>
                <span className="px-3 py-3">Holder</span>
              </div>

              {isLoadingCards ? (
                <div className="flex flex-col gap-1 p-3">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : cards.length === 0 ? (
                <div className="flex min-h-[120px] items-center justify-center p-6 text-sm text-label-secondary">
                  No fuel cards found
                </div>
              ) : (
                cards.map((card) => {
                  const isPicked = card.uuid === pickedCard;
                  return (
                    // A real radio inside a label: the browser gives exclusive
                    // selection, arrow-key navigation and label-wide hit area
                    // for free. The box beside it is the design's checkbox
                    // shape, painted from the radio's state and click-through.
                    <label
                      key={card.uuid}
                      className={cn(
                        "grid min-h-[44px] cursor-pointer grid-cols-[44px_1fr_1fr_1.75fr] items-center border-b border-line text-left text-sm text-label last:border-b-0 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-inset",
                        isPicked ? "bg-surface-secondary" : "hover:bg-surface-secondary",
                      )}
                    >
                      <span className="flex items-center justify-center">
                        <input
                          type="radio"
                          name={CARD_PICK_NAME}
                          value={card.uuid}
                          checked={isPicked}
                          onChange={() => setPickedCard(card.uuid)}
                          // Clicking the row that is already picked clears it —
                          // a radio fires no `change` when it is the checked
                          // one, so the un-pick has to ride on the click.
                          onClick={() => {
                            if (isPicked) setPickedCard(null);
                          }}
                          className="sr-only"
                        />
                        <Checkbox
                          checked={isPicked}
                          tabIndex={-1}
                          aria-hidden
                          className="pointer-events-none"
                        />
                      </span>
                      <span className="truncate px-3 font-medium">{card.card_number}</span>
                      <span className="truncate px-3">{card.nickname || "—"}</span>
                      <span className="truncate px-3">{cardHolder(card)}</span>
                    </label>
                  );
                })
              )}
            </div>
          </form>
        )}
      </div>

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
            This creates a live card on the network for {driverName || "this driver"} — not just a
            record here. It can&apos;t be created twice, so don&apos;t resubmit if this seems to
            hang.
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
    </div>
  );
}
