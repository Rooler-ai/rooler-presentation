import { cn } from "@/shared/lib/cn";
import { IconLink03 } from "@/shared/ui/icons";

interface ProviderLogoProps {
  logoUrl?: string | null;
  name: string;
  className?: string;
  /** Size of the inner image / glyph (defaults to 24px). */
  imgClassName?: string;
}

/**
 * Provider logo box. Uses whatever `logo_url` the backend serves; falls back
 * to the first letter of the provider name when the field is empty.
 */
export function ProviderLogo({ logoUrl, name, className, imgClassName }: ProviderLogoProps) {
  return (
    <div
      className={cn(
        "flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-surface-secondary",
        className,
      )}
      aria-hidden
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="" className={cn("size-6 object-contain", imgClassName)} />
      ) : name ? (
        <span className="text-base font-medium uppercase text-label-secondary">
          {name.slice(0, 1)}
        </span>
      ) : (
        <IconLink03 className="size-5 text-label-tertiary" />
      )}
    </div>
  );
}
