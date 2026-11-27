"use client";

import type { Ref } from "react";
import { QRCodeSVG } from "qrcode.react";

import { cn } from "@/shared/lib/cn";

/**
 * The live QR of a truck's sticker — `value` is the binder's `qr.sticker_url`,
 * the URL the printed code opens, drawn in the browser (nothing leaves the
 * page). It keeps the library's dark-on-white with a quiet zone in both
 * themes: a phone camera needs that contrast, whatever the app's theme.
 * `ref` reaches the `<svg>`, which Download QR / Share turn into a PNG.
 */
export function BinderQrCode({
  value,
  size,
  className,
  ref,
}: {
  value: string;
  size: number;
  className?: string;
  ref?: Ref<SVGSVGElement>;
}) {
  return (
    <QRCodeSVG
      ref={ref}
      value={value}
      size={size}
      level="M"
      marginSize={2}
      role="img"
      aria-label="QR code for this truck's binder"
      className={cn("shrink-0 rounded-xl", className)}
    />
  );
}
