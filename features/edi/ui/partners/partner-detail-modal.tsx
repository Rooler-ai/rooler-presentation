"use client";

import { memo, useState } from "react";

import type { EdiPartnerDetailRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";

import {
  useDeleteEdiPartnerLogoMutation,
  useDeleteEdiPartnerMutation,
  useUploadEdiPartnerLogoMutation,
} from "../../hooks/use-edi-partner-mutations";
import { EdiDetailModal, EdiFactCard } from "../shared";
import { PartnerCapabilitiesTable } from "./partner-capabilities-table";
import { PartnerLogoField } from "./partner-logo-field";
import { PartnerStatusBadge } from "./partner-status-badge";

const dash = (value: string | null | undefined): string | null =>
  value && value.trim() !== "" ? value : null;

export interface PartnerDetailModalProps {
  data: EdiPartnerDetailRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * A connected partner in the agreement modal's shell (Figma 3446:43922). The
 * design only draws the setup-request side of this pair, so the cards carry
 * what a live partner actually has: the addressing Orderful assigned it — the
 * ISA IDs and qualifier that make a document routable — then the broker it
 * bills through, and its per-document readiness.
 *
 * Read-only apart from two things: the mark beside the title, which is the one
 * field the app owns on a synced partner, and Delete.
 */
export function PartnerDetailModal({ data, open, onOpenChange }: PartnerDetailModalProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const deleteMutation = useDeleteEdiPartnerMutation();
  const uploadLogo = useUploadEdiPartnerLogoMutation();
  const deleteLogo = useDeleteEdiPartnerLogoMutation();
  const canUpdate = useCan(PERMISSIONS.EDI_PARTNER_UPDATE);
  /** Delete is the only footer action left, so without it there is no bar. */
  const canDelete = useCan(PERMISSIONS.EDI_PARTNER_DELETE);
  const partnerName = dash(data.partner_organization_name) ?? "this partner";

  /**
   * The mark is the one thing this modal writes. Both calls invalidate the
   * partner keys, which is what brings the new `logo_url` back into `data` and
   * repaints the board card behind the modal.
   */
  const handlePickLogo = async (logo: File) => {
    try {
      await uploadLogo.mutateAsync({ uuid: data.uuid, logo });
      showSuccessToast("Logo updated");
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
      // Rethrown so the mark drops the preview it was showing and goes back to
      // the stored logo — the field cannot tell a refusal from a slow answer.
      throw error;
    }
  };

  const handleClearLogo = async () => {
    try {
      await deleteLogo.mutateAsync(data.uuid);
      showSuccessToast("Logo removed");
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
      throw error;
    }
  };

  return (
    <>
      <EdiDetailModal
        open={open}
        onOpenChange={onOpenChange}
        title={dash(data.partner_organization_name) ?? "EDI Partner"}
        /* Nothing to show a reader who can neither change the mark nor see one:
           an empty, unclickable well would just take up the title bar. */
        titleLeading={
          canUpdate || data.logo_url ? (
            <PartnerLogoField
              logoUrl={data.logo_url}
              partnerName={partnerName}
              isBusy={uploadLogo.isPending || deleteLogo.isPending}
              disabled={!canUpdate}
              onPick={handlePickLogo}
              onClear={handleClearLogo}
            />
          ) : undefined
        }
        titleAdornment={
          <>
            <PartnerStatusBadge status={data.status} />
            {data.is_pilot ? (
              <span className="shrink-0 rounded-full border border-sky-500/40 px-2 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-400">
                Pilot
              </span>
            ) : null}
          </>
        }
        footer={
          canDelete ? (
            <Button
              variant="outline"
              onClick={() => setDeleteOpen(true)}
              className="h-9 cursor-pointer rounded-xl border-line text-destructive shadow-none hover:bg-destructive/10 hover:text-destructive"
            >
              Delete partner
            </Button>
          ) : undefined
        }
      >
        <EdiFactCard
          title="EDI Trading Partner — Addressing"
          facts={[
            { label: "Company Name", value: dash(data.partner_organization_name) },
            { label: "SCAC", value: dash(data.partner_scac) },
            { label: "ISA qualifier", value: dash(data.partner_isa_qualifier) },
            { label: "Orderful account ID", value: dash(data.partner_orderful_edi_account_id) },
            { label: "Live ISA ID", value: dash(data.partner_live_isa_id) },
            { label: "Test ISA ID", value: dash(data.partner_test_isa_id) },
          ]}
        />

        <EdiFactCard
          title="Broker"
          facts={[
            { label: "Broker", value: data.broker?.name ?? "Not linked" },
            { label: "MC number", value: dash(data.broker?.mc_number) },
            { label: "Partner since", value: formatDate(data.created_at) },
            { label: "Last updated", value: formatDate(data.updated_at) },
          ]}
        />

        <section className="overflow-hidden rounded-xl border border-line bg-surface">
          <h3 className="border-b border-line bg-surface-card p-3 text-base/6 font-semibold text-label">
            Readiness
          </h3>
          <PartnerCapabilitiesTable capabilities={data.capabilities ?? []} />
        </section>

        {data.notes ? (
          <section className="rounded-xl border border-line bg-surface p-3">
            <h3 className="text-base/6 font-semibold text-label">Notes</h3>
            <p className="text-sm/5 text-label-secondary">{data.notes}</p>
          </section>
        ) : null}
      </EdiDetailModal>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this partner?"
        description="Soft delete — the document ledger keeps its history readable. This only makes sense for a partner Orderful stopped reporting."
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
        onConfirm={() =>
          deleteMutation.mutate(data.uuid, {
            onSuccess: () => {
              showSuccessToast("Partner deleted");
              setDeleteOpen(false);
              onOpenChange(false);
            },
            onError: (error) => showErrorToast(getErrorMessage(error)),
          })
        }
      />
    </>
  );
}

export default memo(PartnerDetailModal);
