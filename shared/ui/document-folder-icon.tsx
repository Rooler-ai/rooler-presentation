import { useId, type SVGProps } from "react";

import { cn } from "@/shared/lib/cn";

/**
 * Filled folder glyph from the Documents design (Figma 1578:116081). The shape
 * is identical for both states — only the colour changes: the brand primary
 * when the folder holds files, grey when it is empty. Reproduced from the
 * exported asset rather than the stroke `IconFolder`, which is a different
 * illustration. 29×24. Used by the entity Documents tab's folder cards and the
 * candidate's driver-qualification tiles (Figma 5538:79415 / 5538:79683 draw
 * the same path).
 *
 * Both the front flap and the back plate hang off `currentColor`, set by a
 * token class below, so the glyph follows the palette instead of pinning a hex.
 * It used to hardcode the old green brand colour and was left behind when
 * primary went blue (`081f0964`).
 */
export interface DocumentFolderIconProps extends Omit<SVGProps<SVGSVGElement>, "fill"> {
  hasFiles?: boolean;
}

export function DocumentFolderIcon({
  hasFiles = false,
  className,
  ...props
}: DocumentFolderIconProps) {
  // Gradient ids must be unique per instance, or the last-rendered <defs> wins
  // for every folder on the page.
  const gradientId = useId();

  return (
    <svg
      width="29"
      height="24"
      viewBox="0 0 29 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      // Empty folders are a light neutral grey, not `--label-tertiary` — that
      // token is a teal-tinted, much darker grey meant for text.
      className={cn(hasFiles ? "text-primary" : "text-neutral-300", className)}
      {...props}
    >
      {/* Back plate — the same hue shaded down, so it reads as the folder's
          inside rather than a second colour. Only the top edge is ever visible;
          the design barely darkens it there and drops off steeply below, where
          the front path covers it. */}
      <rect width="28.5" height="24" rx="2.5" fill={`url(#${gradientId})`} />
      <path
        d="M0 6.95456C0 5.59599 0 4.9167 0.270067 4.38386C0.504193 3.92192 0.893694 3.52964 1.35395 3.29224C1.88486 3.01839 2.55047 3.01365 3.88169 3.00419C6.87901 2.98287 10.6527 3.0327 11.4906 3.39501C12.9262 4.01581 14.4652 6.27769 15.6855 6.80973C16.435 7.13649 21.286 7.16703 24.9178 7.14196C26.363 7.13198 27.0857 7.12699 27.6242 7.39812C28.1021 7.63874 28.4812 8.01523 28.7252 8.4915C29 9.02816 29 9.74315 29 11.1731V20C29 21.4001 29 22.1002 28.7275 22.635C28.4878 23.1054 28.1054 23.4878 27.635 23.7275C27.1002 24 26.4001 24 25 24H4C2.59987 24 1.8998 24 1.36502 23.7275C0.894619 23.4878 0.512167 23.1054 0.272484 22.635C0 22.1002 0 21.4001 0 20V6.95456Z"
        fill="currentColor"
      />
      <defs>
        <linearGradient
          id={gradientId}
          x1="14.25"
          y1="0"
          x2="14.25"
          y2="24"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="color-mix(in oklch, currentColor 92%, black)" />
          <stop offset="1" stopColor="color-mix(in oklch, currentColor 20%, black)" />
        </linearGradient>
      </defs>
    </svg>
  );
}
