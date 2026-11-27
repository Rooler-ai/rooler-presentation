"use client";

import { useEffect, useState } from "react";

import { useMe } from "@/entities/user";
import { FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { useSignatureCountersignersQuery } from "../../../../../hooks/use-candidate-signatures";

/**
 * "Send a package" for a template with the lease: who countersigns it for the
 * carrier (`countersigner_user_uuid`). Documenso emails them the lease once
 * the driver has signed. The pick comes from `GET /hr/hiring/signature-countersigners`
 * — only the people whose role holds `signature:countersign` — and starts on
 * the sender when they are in it. Nobody in it → Send stays off: an admin has
 * to grant the permission first (left empty, the backend would fall back to
 * the sender and 400 unless they may countersign).
 */
export function SendPackageDialog({
  open,
  onOpenChange,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isPending: boolean;
  onConfirm: (countersignerUserUuid: string) => void;
}) {
  const me = useMe().user;
  const countersignersQuery = useSignatureCountersignersQuery(open);
  const countersigners = countersignersQuery.data;
  const [countersigner, setCountersigner] = useState<string | null>(null);

  // A fresh pick each time the dialog opens (`/me` and the list may resolve after the first render).
  useEffect(() => {
    if (!open) return;
    const mine = countersigners?.find((user) => user.uuid === me?.uuid);
    setCountersigner(mine?.uuid ?? null);
  }, [open, countersigners, me?.uuid]);

  const nobody = countersigners !== undefined && countersigners.length === 0;

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Send a package"
      keepOnOutsidePress
      footer={
        <Button
          disabled={!countersigner || nobody || isPending}
          onClick={() => countersigner && onConfirm(countersigner)}
        >
          Send
        </Button>
      }
    >
      <div className="flex flex-col gap-1.5">
        <span className="text-sm/5 font-medium text-label">Countersigned by</span>
        {nobody ? (
          <p className="text-sm/5 text-label-secondary">
            Nobody can countersign the lease yet. An admin needs to give someone the
            &ldquo;signature:countersign&rdquo; permission first.
          </p>
        ) : (
          <>
            <Select
              value={countersigner ?? undefined}
              onValueChange={setCountersigner}
              disabled={countersignersQuery.isLoading}
            >
              <SelectTrigger className="w-full rounded-md">
                <SelectValue
                  placeholder={
                    countersignersQuery.isLoading ? "Loading…" : "Pick who signs for the carrier"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {countersigners?.map((user) => (
                  <SelectItem key={user.uuid} value={user.uuid}>
                    {user.full_name || user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {countersignersQuery.isError ? (
              <p className="text-xs/4.5 text-label-tertiary">
                Couldn&apos;t load who can countersign. Close and try again.
              </p>
            ) : (
              <p className="text-xs/4.5 text-label-tertiary">
                The lease goes to them after the driver signs.
              </p>
            )}
          </>
        )}
      </div>
    </FormModal>
  );
}
