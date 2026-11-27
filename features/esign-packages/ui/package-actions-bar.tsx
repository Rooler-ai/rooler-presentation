"use client";

import { useState, type ComponentType, type SVGProps } from "react";

import { resolveEsignActions, type EsignAction, type EsignActionKind } from "@/entities/esign";
import type { EsignBoardPackageRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  IconBell,
  IconCopy06,
  IconDownload01,
  IconEdit02,
  IconMail02,
  IconRefreshCw,
  IconUser02,
} from "@/shared/ui/icons";

import { useEsignPackageActions } from "../hooks/use-package-actions";
import { actionNote, ESIGN_ACTION_LABEL } from "../lib/package-row";
import { ResendEmailDialog } from "./resend-email-dialog";

const ACTION_ICON: Partial<Record<EsignActionKind, ComponentType<SVGProps<SVGSVGElement>>>> = {
  countersign: IconEdit02,
  remind: IconBell,
  resend_new_email: IconMail02,
  copy_signing_link: IconCopy06,
  // No glyph on "Fix … and resend" (Figma 6452:122366).
  download_signed: IconDownload01,
  sync: IconRefreshCw,
};

/** The frame's buttons (Figma 6410:112913): 36px, 12px corners, a 16px glyph. */
const BUTTON = "h-9 gap-1.5 rounded-xl px-3 text-sm font-medium shadow-none";
const OUTLINE = cn(BUTTON, "border-line text-label");

/** The primary button of a row: what moves the package forward. */
const PRIMARY: readonly EsignActionKind[] = ["countersign", "remind", "fix_and_resend"];

/**
 * The expanded row's buttons — `resolveEsignActions(row)` minus what the
 * user may not do, then "Open driver profile" when the owner has a page —
 * with the mockup's note beside them and Void's inline confirm under them.
 */
export function PackageActionsBar({
  row,
  profileHref = null,
}: {
  row: EsignBoardPackageRead;
  profileHref?: string | null;
}) {
  const granted: Record<string, boolean> = {
    [PERMISSIONS.SIGNATURE_READ]: useCan(PERMISSIONS.SIGNATURE_READ),
    [PERMISSIONS.SIGNATURE_SEND]: useCan(PERMISSIONS.SIGNATURE_SEND),
    [PERMISSIONS.SIGNATURE_COUNTERSIGN]: useCan(PERMISSIONS.SIGNATURE_COUNTERSIGN),
  };
  const actions = resolveEsignActions(row).filter((a) => granted[a.permission]);
  const run = useEsignPackageActions(row);
  const [confirmVoid, setConfirmVoid] = useState(false);
  const [resendOpen, setResendOpen] = useState(false);

  const note = actionNote(
    row,
    actions.map((a) => a.kind),
  );
  const voidAction = actions.find((a) => a.kind === "void");
  const buttons = actions.filter((a) => a.kind !== "void");
  const primary = buttons.find((a) => PRIMARY.includes(a.kind));

  const onClick = (action: EsignAction) => {
    switch (action.kind) {
      case "countersign":
        return void run.countersign();
      case "remind":
        return run.remind.mutate(action.route);
      case "resend_new_email":
        return setResendOpen(true);
      case "copy_signing_link":
        return void run.copySigningLink();
      case "fix_and_resend":
        return run.fixAndResend.mutate();
      case "download_signed":
        return run.download.mutate();
      case "sync":
        return run.sync.mutate();
      case "void":
        return setConfirmVoid(true);
    }
  };

  if (actions.length === 0 && !note && !profileHref) return null;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {buttons.map((action) => {
          const Icon = ACTION_ICON[action.kind];
          return (
            <Button
              key={action.kind}
              type="button"
              variant={action === primary ? "default" : "outline"}
              className={action === primary ? BUTTON : OUTLINE}
              disabled={run.busy}
              onClick={() => onClick(action)}
            >
              {Icon ? <Icon className="size-4" aria-hidden /> : null}
              {ESIGN_ACTION_LABEL[action.kind]}
            </Button>
          );
        })}
        {profileHref ? (
          <Button asChild variant="outline" className={OUTLINE}>
            <ScopedLink href={profileHref}>
              <IconUser02 className="size-4" aria-hidden />
              Open driver profile
            </ScopedLink>
          </Button>
        ) : null}
        {voidAction ? (
          <Button
            type="button"
            variant="outline"
            className={cn(BUTTON, "border-line text-accent-red")}
            disabled={run.busy || confirmVoid}
            onClick={() => onClick(voidAction)}
          >
            {ESIGN_ACTION_LABEL.void}
          </Button>
        ) : null}
        {note ? <span className="text-[13px] text-label-secondary">{note}</span> : null}
      </div>

      {voidAction && confirmVoid ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2.5 rounded-xl border border-accent-red/30 bg-accent-red/5 px-3 py-2.5"
        >
          <span className="min-w-0 flex-[1_1_240px] text-sm text-label">
            Void this package? The signing link stops working and nothing unsigned can be signed.
          </span>
          <Button
            type="button"
            variant="outline"
            className={OUTLINE}
            disabled={run.voidPackage.isPending}
            onClick={() => setConfirmVoid(false)}
          >
            Keep
          </Button>
          <Button
            type="button"
            variant="destructive"
            className={BUTTON}
            disabled={run.voidPackage.isPending}
            onClick={() =>
              run.voidPackage.mutate(voidAction.route, { onSuccess: () => setConfirmVoid(false) })
            }
          >
            Void package
          </Button>
        </div>
      ) : null}

      {actions.some((a) => a.kind === "resend_new_email") ? (
        <ResendEmailDialog
          open={resendOpen}
          onOpenChange={setResendOpen}
          sentTo={row.sent_to_email}
          currentEmail={row.current_email}
          isPending={run.resendToEmail.isPending}
          onConfirm={(email) =>
            run.resendToEmail.mutate(email, { onSuccess: () => setResendOpen(false) })
          }
        />
      ) : null}
    </div>
  );
}
