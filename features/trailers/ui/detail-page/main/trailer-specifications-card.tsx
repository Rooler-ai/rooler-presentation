import type { TrailerRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { fmtInt } from "@/shared/lib/telemetry-format";
import { triStateLabel } from "@/shared/lib/tri-state";
import { formatFeetInches } from "@/shared/lib/units";
import { InfoGridCard, type InfoGridItem } from "@/shared/ui";
import { IconTool01 } from "@/shared/ui/icons";

/** A spec figure with its unit, or `null` when unset. */
const withUnit = (value: number | null | undefined, unit: string) =>
  value == null ? null : `${fmtInt(value)} ${unit}`;

const specificationItems = (trailer: TrailerRead): InfoGridItem[] => [
  // Dimensions read in feet-inches, as the truck's card and the load's
  // "Routed as" line do; the edit form takes them in inches.
  { label: "Height", value: formatFeetInches(trailer.height_in) },
  { label: "Width", value: formatFeetInches(trailer.width_in) },
  { label: "Length", value: formatFeetInches(trailer.length_in) },
  // California and Idaho restrict on it (the rule itself is in feet).
  { label: "Kingpin to rear axle", value: formatFeetInches(trailer.kingpin_to_rear_axle_in) },
  { label: "Axle count", value: trailer.axle_count ?? null },
  { label: "Tire count", value: trailer.tire_count ?? null },
  { label: "Empty weight", value: withUnit(trailer.empty_weight_lbs, "lbs"), span: "full" },
  // The edit mode's Aerodynamics group.
  { label: "Side skirts", value: triStateLabel(trailer.has_side_skirts) },
  { label: "Tail fairing", value: triStateLabel(trailer.has_tail_fairing) },
];

/**
 * The trailer's Specifications card — the truck page's twin: the dimensions,
 * weights and aero devices routing and the driver app's road alerts judge the
 * rig against, straight off the trailer record. Its edit-mode counterpart
 * lives in `TrailerEditMain`.
 */
export function TrailerSpecificationsCard({
  trailer,
  className,
}: {
  trailer: TrailerRead;
  className?: string;
}) {
  return (
    <InfoGridCard
      icon={IconTool01}
      title="Specifications"
      items={specificationItems(trailer)}
      // 12px all around, as the cards beside it.
      className={cn("p-3", className)}
    />
  );
}
