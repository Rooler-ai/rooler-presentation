"use client";

import { useEffect, useRef, useState } from "react";

import type { AssetVehicleKind } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { useAssetPhotoQuery } from "../../hooks/use-asset-files";
import { InventoryAssetGlyph } from "./inventory-asset-glyph";

/**
 * The 48px tile before an asset's name (Figma 6614:147270): the asset's
 * picture — the first image in its Photos folder, as on its page — else the
 * type's glyph. The list read carries no picture, so each tile asks the file
 * manager for its own, and only once it scrolls into view: a long list costs
 * the rows on screen, not every row. The same query as the asset page's rail,
 * so an upload anywhere refreshes both.
 */
export function InventoryAssetThumb({
  assetUuid,
  appliesTo,
  className,
}: {
  assetUuid: string;
  appliesTo: AssetVehicleKind | null | undefined;
  className?: string;
}) {
  const canRead = useCan(PERMISSIONS.FILE_READ);
  const ref = useRef<HTMLSpanElement>(null);
  const [inView, setInView] = useState(false);
  // A signed link that stopped answering: the glyph, until a fresh link arrives.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);

  useEffect(() => {
    if (inView || !canRead) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      // A little ahead of the fold, so a scrolled-to row has its picture.
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [inView, canRead]);

  const photo = useAssetPhotoQuery(assetUuid, { enabled: canRead && inView });
  const url = photo.data?.url ?? null;

  return (
    <span ref={ref} className={cn("flex size-12 shrink-0", className)}>
      {url && url !== brokenUrl ? (
        // Plain <img>: a short-lived signed link to the file store, which next/image has no loader for.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          loading="lazy"
          className="size-full rounded-xl border border-line bg-surface-secondary object-cover"
          onError={() => setBrokenUrl(url)}
        />
      ) : (
        <InventoryAssetGlyph appliesTo={appliesTo} className="size-full" />
      )}
    </span>
  );
}
