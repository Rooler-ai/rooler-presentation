import type { AssetVehicleKind } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { IconContainer, IconTool01, IconTruck01 } from "@/shared/ui/icons";

/**
 * The 48px tile before an asset's name (Figma 6614:147270 "Tapcard") when the
 * asset has no picture: the type's glyph (truck gear, trailer gear, or a tool
 * for either). `InventoryAssetThumb` shows the picture when there is one.
 */
export function InventoryAssetGlyph({
  appliesTo,
  className,
}: {
  appliesTo: AssetVehicleKind | null | undefined;
  className?: string;
}) {
  const Icon =
    appliesTo === "truck" ? IconTruck01 : appliesTo === "trailer" ? IconContainer : IconTool01;
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-secondary text-label-secondary",
        className,
      )}
    >
      <Icon className="size-5" />
    </span>
  );
}
