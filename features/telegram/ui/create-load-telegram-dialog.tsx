"use client";

import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import { logger } from "@/shared/lib";

import { useState, useEffect } from "react";
import { loadsCreateLoadAutoTelegram } from "@/shared/api/generated/loads/loads";
import type { CreateLoadAutoTelegramRequest } from "@/shared/api/generated/models";
import { toast } from "sonner";
import { Button } from "@/shared/ui/components/button";
import { Label } from "@/shared/ui/components/label";
import { Input } from "@/shared/ui/components/input";
import { EntitySelect } from "@/shared/ui";
import {
  COMPANY_REQUIRED_MESSAGE,
  useSelectedCompanyUuids,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import { Spinner } from "@/shared/ui/components/spinner";
import { CreateBrokerForm } from "@/entities/broker";
import { CircleAlert, CircleCheckIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";

interface CreateLoadTelegramDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Telegram session UUID */
  sessionUuid: string;
  /** Telegram chat ID */
  chatId: number;
  /** Selected message IDs */
  messageIds: number[];
  /** Called on successful creation */
  onSuccess?: () => void;
}

export function CreateLoadTelegramDialog({
  open,
  onOpenChange,
  sessionUuid,
  chatId,
  messageIds,
  onSuccess,
}: CreateLoadTelegramDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [loadNumber, setLoadNumber] = useState("");
  const [selectedBroker, setSelectedBroker] = useState<string | null>(null);
  const [selectedDriver, setSelectedDriver] = useState<string | null>(null);
  // The load's company: the picked driver's, else the operator's pick, else
  // the page's one company. Under several companies with neither, the
  // company picker below asks (the backend 422s without one).
  const [pickedCompany, setPickedCompany] = useState<string | null>(null);
  const [driverCompany, setDriverCompany] = useState<string | null>(null);
  const [companyMissing, setCompanyMissing] = useState(false);
  const singleCompanyId = useSingleCompanyId();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const targetCompany = useTargetCompanyUuid(driverCompany ?? pickedCompany);
  const askCompany = singleCompanyId === null;

  // Broker creation dialog state
  const [isCreateBrokerDialogOpen, setIsCreateBrokerDialogOpen] = useState(false);

  // Clear form state when dialog closes
  useEffect(() => {
    if (!open) {
      setLoadNumber("");
      setSelectedBroker(null);
      setSelectedDriver(null);
      setPickedCompany(null);
      setDriverCompany(null);
      setCompanyMissing(false);
      setIsSubmitting(false);
    }
  }, [open]);

  const handleSubmit = async () => {
    if (!loadNumber || !selectedBroker) {
      toast.custom(() => (
        <div className="rounded-md border border-red-500/50 px-4 py-3 text-red-600 bg-background shadow-lg">
          <p className="text-sm">
            <CircleAlert
              className="me-3 -mt-0.5 inline-flex opacity-60"
              size={16}
              aria-hidden="true"
            />
            Load number and broker are required
          </p>
        </div>
      ));
      return;
    }
    if (!targetCompany) {
      setCompanyMissing(true);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: CreateLoadAutoTelegramRequest = {
        session_uuid: sessionUuid,
        chat_id: String(chatId),
        message_ids: messageIds,
        load_number: loadNumber,
        broker_uuid: selectedBroker,
        driver_uuid: selectedDriver || undefined,
      };
      await loadsCreateLoadAutoTelegram(
        withCompanyUuid(payload, targetCompany, singleCompanyId) as never,
      );

      toast.custom(() => (
        <div className="rounded-md border border-emerald-500/50 px-4 py-3 text-emerald-600 bg-background shadow-lg">
          <p className="text-sm">
            <CircleCheckIcon
              className="me-3 -mt-0.5 inline-flex opacity-60"
              size={16}
              aria-hidden="true"
            />
            Load creation started! AI is extracting details from {messageIds.length} message
            {messageIds.length > 1 ? "s" : ""}.
          </p>
        </div>
      ));

      onOpenChange(false);
      onSuccess?.();
    } catch (error: unknown) {
      // HTTP failures are already reported by the interceptor (no-op here).
      logger.captureException(error, { source: "create-load-telegram-dialog/submit" });
      showApiErrorToast(error, "Could not create the load. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Load from Messages</DialogTitle>
            <DialogDescription>
              AI will extract load details from {messageIds.length} selected message
              {messageIds.length > 1 ? "s" : ""}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            {/* Load Number */}
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">
                Load Number <span className="text-destructive">*</span>
              </Label>
              <Input
                value={loadNumber}
                onChange={(e) => setLoadNumber(e.target.value)}
                placeholder="LD-2024-001"
                className="h-9"
                required
              />
            </div>

            {/* Broker */}
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">
                Broker <span className="text-destructive">*</span>
              </Label>
              <EntitySelect
                entityType="broker"
                value={selectedBroker}
                onChange={setSelectedBroker}
                placeholder="Select broker"
                showAddButton
                onAddClick={() => setIsCreateBrokerDialogOpen(true)}
              />
            </div>

            {/* Company — only when several are selected; a picked driver decides it. */}
            {askCompany ? (
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">
                  Company <span className="text-destructive">*</span>
                </Label>
                <EntitySelect
                  entityType="company"
                  value={driverCompany ?? pickedCompany}
                  onChange={(uuid) => {
                    setPickedCompany(uuid);
                    setCompanyMissing(false);
                    // A driver of another company cannot take this load.
                    if (driverCompany && uuid !== driverCompany) {
                      setSelectedDriver(null);
                      setDriverCompany(null);
                    }
                  }}
                  params={{ only: selectedCompanyUuids ?? undefined }}
                  placeholder="Choose a company"
                />
                {companyMissing ? (
                  <p className="mt-1 text-xs text-destructive">{COMPANY_REQUIRED_MESSAGE}</p>
                ) : null}
              </div>
            ) : null}

            {/* Driver (Optional) */}
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Driver (Optional)</Label>
              <EntitySelect
                entityType="driver"
                params={{ requireActiveContract: true, companyUuid: pickedCompany }}
                value={selectedDriver}
                onChange={setSelectedDriver}
                onSelect={(option) => {
                  setDriverCompany(option?.company?.uuid ?? null);
                  if (option?.company) setCompanyMissing(false);
                }}
                placeholder="Select driver"
                allowNone
              />
            </div>

            {/* Actions */}
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={handleClose}
                disabled={isSubmitting}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting || !loadNumber || !selectedBroker}
                className="flex-1"
              >
                {isSubmitting ? (
                  <>
                    <Spinner className="mr-2" />
                    Creating...
                  </>
                ) : (
                  "Create Load"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Broker Creation Dialog */}
      <Dialog open={isCreateBrokerDialogOpen} onOpenChange={setIsCreateBrokerDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Broker</DialogTitle>
            <DialogDescription>Add a new broker to your system</DialogDescription>
          </DialogHeader>
          <CreateBrokerForm
            onCancel={() => setIsCreateBrokerDialogOpen(false)}
            onCreated={async (newBroker) => {
              setSelectedBroker(newBroker.uuid);
              setIsCreateBrokerDialogOpen(false);
              toast.custom(() => (
                <div className="rounded-md border border-emerald-500/50 px-4 py-3 text-emerald-600 bg-background shadow-lg">
                  <p className="text-sm">
                    <CircleCheckIcon
                      className="me-3 -mt-0.5 inline-flex opacity-60"
                      size={16}
                      aria-hidden="true"
                    />
                    {`Broker "${newBroker.name}" created successfully`}
                  </p>
                </div>
              ));
            }}
            className="mt-4"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
