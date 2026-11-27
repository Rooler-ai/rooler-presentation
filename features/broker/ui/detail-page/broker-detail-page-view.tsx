"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { NotesActivityTabs } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowNarrowLeft, IconEdit02 } from "@/shared/ui/icons";
import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useBrokerDetailQuery } from "@/entities/broker";

import { BrokerDetailsCard } from "./broker-details-card";
import { BrokerAddressEditCard } from "./edit/broker-address-edit-card";
import { BrokerDetailsEditPanel } from "./edit/broker-details-edit-panel";
import { useBrokerEditMode } from "./edit/use-broker-edit-mode";
import { BrokerAddressCard } from "./main/broker-address-card";
import { BrokerBillingCard } from "./main/broker-billing-card";

export type BrokerDetailPageViewProps = {
  brokerUuid: string;
  /** Back navigation (header arrow + error state button). */
  onBack: () => void;
  /**
   * That broker's AR invoices, composed in the widget layer (it wires
   * cross-feature UI together), so the route passes it in — a feature may not
   * import another feature (FSD).
   */
  arInvoicesSlot?: ReactNode;
  /** `FilesSection` for the rail's Files pill, injected from the app layer. */
  filesSlot?: ReactNode;
};

/**
 * Broker detail page (Figma 3998:85744): a 54px header (back arrow, name,
 * Edit/Cancel/Save) over one screen — Address and Billing side by side above
 * that broker's AR invoices, beside a persistent rail of Broker Details and
 * the Files / Activity / Notes switcher.
 *
 * The design refresh dropped the Main / Documents / Accounting tab strip:
 * Accounting is now the AR invoices section in the main column, Documents is
 * the rail's Files pill, and the old General / Contact cards were folded into
 * `BrokerDetailsCard`.
 */
export function BrokerDetailPageView({
  brokerUuid,
  onBack,
  arInvoicesSlot,
  filesSlot,
}: BrokerDetailPageViewProps) {
  const { data: broker, isLoading, isError } = useBrokerDetailQuery(brokerUuid);
  useBreadcrumbLabel(brokerUuid, broker?.name ?? null);

  const canUpdate = useCan(PERMISSIONS.BROKER_UPDATE);
  const edit = useBrokerEditMode(broker);

  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col gap-1 bg-surface-secondary">
        <Skeleton className="h-[54px] w-full" />
        <div className="flex flex-1 gap-1">
          <Skeleton className="h-full flex-1" />
          <Skeleton className="h-full w-[412px]" />
        </div>
      </div>
    );
  }

  if (isError || !broker) {
    return (
      <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">This broker could not be loaded.</p>
        <Button variant="outline" onClick={onBack}>
          <IconArrowNarrowLeft className="mr-2 size-4" aria-hidden="true" /> Back to brokers
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
      {/* Header — 54px, the height the brokers list header uses, so the rule
          under it stays put when you click a row and come back. The status
          pill now lives in the rail's Broker Details card, not here. */}
      <header className="flex h-[54px] shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" onClick={onBack} aria-label="Back to brokers">
            <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
          </button>
          <h1 className="truncate text-xl/8 font-medium text-label">{broker.name || "Broker"}</h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {edit.isEditing ? (
            <>
              <Button
                variant="outline"
                className="h-9 rounded-[10px] px-4"
                onClick={edit.cancelEditing}
                disabled={edit.isSaving}
              >
                Cancel
              </Button>
              <Button
                className="h-9 rounded-[10px] px-4"
                onClick={() => void edit.submitEdit()}
                disabled={edit.isSaving}
              >
                {edit.isSaving ? <Spinner className="size-4" /> : null}
                Save
              </Button>
            </>
          ) : canUpdate ? (
            <Button
              variant="outline"
              className="h-9 rounded-[10px] px-3"
              onClick={edit.startEditing}
            >
              <IconEdit02 className="size-4" aria-hidden="true" />
              Edit
            </Button>
          ) : null}
        </div>
      </header>

      {/* The 4px `bg-surface-secondary` seams between the cards are the row's
          own `gap-1` showing through — no card draws a border of its own.

          `xl` is the one breakpoint the whole page turns on: below it the rail
          stacks under the main column and the page scrolls as a whole (the
          rail is the only home of MC number / contact / tags / files, so it
          must never be hidden); at `xl` the two columns each own their height
          and scroll independently. */}
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary pt-1 xl:flex-row xl:overflow-hidden">
        {/* Edit mode keeps every block in the slot it occupies in view mode —
            the editable surfaces swap to their form counterparts, so pressing
            Edit rewrites fields in place instead of relaying them. Billing has
            no editable fields and rides along unchanged. */}
        <div
          className={cn(
            "flex flex-col gap-1 xl:min-h-0 xl:min-w-0 xl:flex-1",
            // No AR table to own the leftover height while editing, so at `xl`
            // the column itself takes the overflow a tall form can produce.
            edit.isEditing && "xl:overflow-y-auto",
          )}
        >
          <div className="grid shrink-0 grid-cols-1 gap-1 xl:grid-cols-2">
            {edit.isEditing ? (
              <BrokerAddressEditCard form={edit.forms.address} />
            ) : (
              <BrokerAddressCard broker={broker} />
            )}
            <BrokerBillingCard broker={broker} />
          </div>
          {/* Read-only and unrelated to the draft — hidden while editing so the
              forms are the only thing on screen. The grid fills its frame and
              scrolls inside it, so the frame has to be a definite height: the
              leftover column height at `xl`, a fixed block while stacked. */}
          {!edit.isEditing && arInvoicesSlot ? (
            <div className="flex h-[520px] shrink-0 flex-col xl:h-auto xl:min-h-0 xl:flex-1">
              {arInvoicesSlot}
            </div>
          ) : null}
        </div>

        <aside className="shrink-0 xl:w-[412px] xl:overflow-y-auto">
          <div className="flex flex-col gap-1 xl:min-h-full">
            {edit.isEditing ? (
              <BrokerDetailsEditPanel
                generalForm={edit.forms.general}
                contactForm={edit.forms.contact}
              />
            ) : (
              <BrokerDetailsCard broker={broker} />
            )}
            <NotesActivityTabs
              ownerUuid={brokerUuid}
              ownerType="brokers"
              filesSlot={filesSlot}
              className="flex-1 bg-surface px-4 pt-3 pb-4"
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
