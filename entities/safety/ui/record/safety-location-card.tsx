"use client";

import { cn } from "@/shared/lib/cn";
import { DetailSideCard } from "@/shared/ui/detail-side-card";
import { copyToClipboardWithToast } from "@/shared/ui/copy-to-clipboard";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconCopy06 } from "@/shared/ui/icons";
import { TruncatedText } from "@/shared/ui/truncated-text";
import { MapShieldMarker, VehicleMapSurface } from "@/shared/ui/vehicle-map-surface";

/**
 * A Safety record's Location rail card (Figma 5985:72512): a 150px map with
 * the red shield pin over an address box — the place, "City, ST · date"
 * under it, and a copy button for the whole address. The map is the app's
 * lazy surface; `resolving` shows bars while a geocoder looks the address
 * up. With no point (and nothing resolving) the map is left out and the
 * address box stands alone, rather than an empty map.
 */
export function SafetyLocationCard({
  title = "Location",
  latitude,
  longitude,
  resolving = false,
  line,
  sub,
  copyText,
}: {
  title?: string;
  latitude: number | null | undefined;
  longitude: number | null | undefined;
  resolving?: boolean;
  line: string;
  sub?: string;
  /** What Copy puts on the clipboard; no button without it. */
  copyText?: string | null;
}) {
  const showMap = resolving || (latitude != null && longitude != null);
  return (
    <DetailSideCard title={title} divider={false}>
      <div className="flex flex-col">
        {showMap ? (
          <div className="relative z-10 h-[150px] w-full overflow-hidden rounded-2xl bg-surface-secondary">
            {resolving ? (
              <Skeleton className="size-full rounded-2xl" />
            ) : (
              <ReportingBoundary name="safety-location-map" variant="compact">
                <VehicleMapSurface
                  latitude={latitude ?? null}
                  longitude={longitude ?? null}
                  zoom={9}
                  className="h-[150px] w-full rounded-2xl"
                  marker={<MapShieldMarker />}
                />
              </ReportingBoundary>
            )}
          </div>
        ) : null}
        <div
          className={cn(
            "flex items-center justify-between gap-3 border border-line bg-surface px-3",
            showMap ? "-mt-6 rounded-b-2xl pt-8 pb-2" : "rounded-2xl py-2",
          )}
        >
          <div className="flex min-w-0 flex-col">
            <TruncatedText className="text-sm/5 font-medium text-label">{line}</TruncatedText>
            {sub ? (
              <TruncatedText className="text-xs/4.5 font-medium text-label-secondary">
                {sub}
              </TruncatedText>
            ) : null}
          </div>
          {copyText ? (
            <button
              type="button"
              aria-label="Copy the address"
              title="Copy the address"
              onClick={() => void copyToClipboardWithToast(copyText, "Address")}
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-label hover:bg-surface-secondary"
            >
              <IconCopy06 className="size-5" aria-hidden />
            </button>
          ) : null}
        </div>
      </div>
    </DetailSideCard>
  );
}
