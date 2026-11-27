"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { customInstance } from "@/shared/api/custom-instance";
import { cn } from "@/shared/lib/cn";
import { useScopeKey } from "@/shared/tenancy";
import { Badge } from "@/shared/ui/components/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/components/dialog";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { TagBadge, useTagItemsQuery, type TagRead, type TaggedItemRef } from "@/entities/tag";

/**
 * How to present each owner type: detail endpoint for name resolution and a
 * defensive name extractor (`/tags/items` returns only `owner_type` +
 * `owner_uuid`). Unknown types fall back to a humanized type + uuid.
 */
const OWNER_PRESENTATION: Record<
  string,
  { label: string; endpoint: string; getName: (entity: Record<string, unknown>) => unknown }
> = {
  loads: { label: "Load", endpoint: "/api/v1/loads", getName: (e) => e.load_number },
  drivers: {
    label: "Driver",
    endpoint: "/api/v1/drivers",
    getName: (e) => (e.user as Record<string, unknown> | undefined)?.full_name ?? e.full_name,
  },
  brokers: { label: "Broker", endpoint: "/api/v1/brokers", getName: (e) => e.name },
  trucks: { label: "Truck", endpoint: "/api/v1/trucks", getName: (e) => e.truck_number },
  trailers: {
    label: "Trailer",
    endpoint: "/api/v1/trailers",
    getName: (e) => e.trailer_number,
  },
  claims: { label: "Claim", endpoint: "/api/v1/safety/claims", getName: (e) => e.claim_id },
};

const humanizeOwnerType = (type: string) =>
  type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function ItemName({ item }: { item: TaggedItemRef }) {
  const presentation = OWNER_PRESENTATION[item.owner_type];
  const scopeKey = useScopeKey();
  const { data, isLoading } = useQuery({
    queryKey: ["tag-item-name", scopeKey, item.owner_type, item.owner_uuid],
    queryFn: () =>
      customInstance<Record<string, unknown>>({
        url: `${presentation!.endpoint}/${item.owner_uuid}`,
        method: "GET",
      }),
    enabled: Boolean(scopeKey) && Boolean(presentation),
    staleTime: 5 * 60_000,
    retry: false,
  });

  if (!presentation) return <span className="truncate text-sm">{item.owner_uuid}</span>;
  if (isLoading) return <Skeleton className="h-4 w-32 rounded-sm" />;
  const name = data ? presentation.getName(data) : null;
  return (
    <span className="truncate text-sm">
      {typeof name === "string" && name.trim() ? name : item.owner_uuid}
    </span>
  );
}

export interface TagItemsDialogProps {
  tag: TagRead | null;
  onOpenChange: (open: boolean) => void;
}

/** Tag-filtered view: every entity carrying the tag, filterable by type. */
export function TagItemsDialog({ tag, onOpenChange }: TagItemsDialogProps) {
  const { data, isLoading } = useTagItemsQuery(tag?.uuid, Boolean(tag));
  const [typeFilter, setTypeFilter] = useState<string | null>(null);

  const items = useMemo(() => data?.items ?? [], [data?.items]);
  const ownerTypes = useMemo(() => [...new Set(items.map((i) => i.owner_type))].sort(), [items]);
  const visible = typeFilter ? items.filter((i) => i.owner_type === typeFilter) : items;

  return (
    <Dialog open={Boolean(tag)} onOpenChange={(open) => !open && onOpenChange(false)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {tag && <TagBadge name={tag.name} color={tag.color} />}
            <span className="text-sm font-normal text-muted-foreground">
              {data
                ? `${data.total} tagged ${data.total === 1 ? "entity" : "entities"}`
                : "Tagged entities"}
            </span>
          </DialogTitle>
        </DialogHeader>

        {ownerTypes.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTypeFilter(null)}
              className={cn(
                "cursor-pointer rounded-md border px-2 py-0.5 text-xs",
                typeFilter === null
                  ? "border-primary bg-primary/10"
                  : "text-muted-foreground hover:bg-accent",
              )}
            >
              All
            </button>
            {ownerTypes.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter(typeFilter === type ? null : type)}
                className={cn(
                  "cursor-pointer rounded-md border px-2 py-0.5 text-xs",
                  typeFilter === type
                    ? "border-primary bg-primary/10"
                    : "text-muted-foreground hover:bg-accent",
                )}
              >
                {OWNER_PRESENTATION[type]?.label ?? humanizeOwnerType(type)}
              </button>
            ))}
          </div>
        )}

        <div className="max-h-[50vh] space-y-1 overflow-y-auto">
          {isLoading ? (
            <>
              <Skeleton className="h-9 w-full rounded-md" />
              <Skeleton className="h-9 w-full rounded-md" />
              <Skeleton className="h-9 w-3/4 rounded-md" />
            </>
          ) : visible.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              This tag isn&apos;t attached to anything yet.
            </p>
          ) : (
            visible.map((item) => (
              <div
                key={`${item.owner_type}:${item.owner_uuid}`}
                className="flex items-center gap-2 rounded-md border px-3 py-2"
              >
                <Badge
                  variant="outline"
                  className="h-5 shrink-0 rounded-md px-1.5 text-[10px] font-semibold uppercase tracking-wide"
                >
                  {OWNER_PRESENTATION[item.owner_type]?.label ?? humanizeOwnerType(item.owner_type)}
                </Badge>
                <ItemName item={item} />
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                  {new Date(item.tagged_at).toLocaleDateString("en-US")}
                </span>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
