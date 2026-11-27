"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/shared/lib/cn";
import { showErrorToast } from "@/shared/ui";
import { IconImage01, IconXClose } from "@/shared/ui/icons";

/**
 * What `POST /edi/partners/{uuid}/logo` accepts (BAC-381). The picker only
 * spares the operator a round trip — the server decides.
 */
const LOGO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];

export interface PartnerLogoFieldProps {
  /** The stored mark, or `null` when the partner has none. */
  logoUrl: string | null | undefined;
  /** Alt text, and what the empty mark is labelled for a screen reader. */
  partnerName: string;
  /** An upload or a removal is in flight. */
  isBusy?: boolean;
  disabled?: boolean;
  /**
   * Both must settle: the mark shows the picked file (or an empty well) before
   * the server has answered, and a rejection is what puts the stored logo back.
   * Report the failure to the user in there — this only undoes its own guess.
   */
  onPick: (file: File) => Promise<void>;
  onClear: () => Promise<void>;
}

/**
 * The partner's mark in the detail modal's title bar: the logo it has, an
 * invitation when it has none, and a Remove badge on hover once there is one.
 *
 * The whole mark is the picker — a 40px square has no room for two buttons
 * side by side, and clicking a logo to replace it is the gesture people expect
 * from an avatar. The badge sits outside that button rather than inside it:
 * nesting one button in another is invalid, and a screen reader would never
 * reach the second.
 *
 * Both actions hit the server immediately. The logo is its own endpoint, not a
 * field on `EdiPartnerUpdate`, and this modal has no Save to wait for.
 */
export function PartnerLogoField({
  logoUrl,
  partnerName,
  isBusy = false,
  disabled = false,
  onPick,
  onClear,
}: PartnerLogoFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  /** A removal the server has not confirmed yet — the mark empties on the click. */
  const [isCleared, setIsCleared] = useState(false);

  /**
   * The picked file shows straight away, before the upload answers. Revoked
   * when it changes or the field unmounts — an object URL pins its blob until
   * it is.
   */
  const pickedUrl = useMemo(
    () => (pickedFile ? URL.createObjectURL(pickedFile) : null),
    [pickedFile],
  );
  useEffect(() => {
    if (!pickedUrl) return;
    return () => URL.revokeObjectURL(pickedUrl);
  }, [pickedUrl]);

  // Whatever the partner comes back carrying settles it: the upload landed and
  // the stored URL is the truth, or the removal did and there is nothing left.
  useEffect(() => {
    setPickedFile(null);
    setIsCleared(false);
  }, [logoUrl]);

  const shownUrl = pickedUrl ?? (isCleared ? null : (logoUrl ?? null));
  const isDisabled = disabled || isBusy;

  const handleInputChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    // Reset first: picking the same file twice in a row fires no change event
    // otherwise, so a re-pick after a failed upload would look ignored.
    event.target.value = "";
    if (!picked) return;
    if (!LOGO_TYPES.includes(picked.type)) {
      showErrorToast("Pick a JPEG, PNG, WebP or SVG image");
      return;
    }

    setPickedFile(picked);
    setIsCleared(false);
    try {
      await onPick(picked);
    } catch {
      // Reported by the caller; here it only means the mark must go back to
      // whatever the partner actually has.
      setPickedFile(null);
    }
  };

  const handleClear = async () => {
    setPickedFile(null);
    setIsCleared(true);
    try {
      await onClear();
    } catch {
      setIsCleared(false);
    }
  };

  return (
    <div className="group/logo relative shrink-0 print:hidden">
      <input
        ref={inputRef}
        type="file"
        accept={LOGO_TYPES.join(",")}
        className="hidden"
        onChange={(event) => void handleInputChange(event)}
        disabled={isDisabled}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isDisabled}
        aria-label={shownUrl ? `Replace the ${partnerName} logo` : `Add a logo for ${partnerName}`}
        className={cn(
          "flex size-10 cursor-pointer items-center justify-center overflow-hidden",
          "rounded-[10px] border border-line bg-surface-card",
          "transition-colors hover:border-primary/40",
          "disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-line",
        )}
      >
        {shownUrl ? (
          // Plain <img>: a partner's logo can be hosted anywhere, and
          // `next/image` would need every such host in `remotePatterns` —
          // the same call the board card makes.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shownUrl}
            alt={`${partnerName} logo`}
            className={cn("size-full object-contain p-1", isBusy && "opacity-50")}
          />
        ) : (
          <IconImage01 className={cn("size-4 text-primary", isBusy && "opacity-50")} />
        )}
      </button>

      {shownUrl && !isDisabled ? (
        <button
          type="button"
          onClick={() => void handleClear()}
          aria-label={`Remove the ${partnerName} logo`}
          className={cn(
            "absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full",
            "border border-line bg-surface text-label-secondary shadow-sm",
            "cursor-pointer transition-opacity hover:text-status-red",
            // Pointer users see it on hover; keyboard users when it is focused.
            "opacity-0 group-hover/logo:opacity-100 focus-visible:opacity-100",
          )}
        >
          <IconXClose className="size-3" />
        </button>
      ) : null}
    </div>
  );
}
