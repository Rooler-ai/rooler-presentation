"use client";

import type { ReactNode } from "react";

import type { AssetAssignmentRead, InventoryAssetRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { DetailSideCard, OutlineStatusBadge, ScopedLink, TruncatedText } from "@/shared/ui";
import { ReportingBoundary } from "@/shared/ui/error-boundary";

import { formatAmount } from "../../lib/formatters";
import { conditionLabel } from "../../model/condition";
import {
  outForLabel,
  signaturePresentation,
  stintUnitNumber,
  type OpenStintFacts,
} from "../../model/history";
import { inventoryAssetStatusPresentation } from "../../model/status";
import { InventoryAssetPhoto } from "./inventory-asset-photo";

const Empty = () => <span className="text-label-tertiary">—</span>;

/** The frame's rows: a 132px secondary label, the value beside it, inside a bordered 12px box. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-5 items-center gap-4 text-sm/5 font-medium">
      <span className="w-[132px] shrink-0 text-label-secondary">{label}</span>
      <div className="min-w-0 flex-1 truncate text-label">{children}</div>
    </div>
  );
}

const Box = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col gap-1.5 rounded-xl border border-line p-3">{children}</div>
);

const Pill = ({ label, color }: { label: string; color: string }) => (
  <OutlineStatusBadge wide label={<span style={{ color }}>{label}</span>} />
);

const linkClass = "text-primary underline underline-offset-2 hover:text-primary/80";

/**
 * The asset page's rail (Figma 6629:150922): the asset's picture; **Asset
 * info** — the status pill by the title; name, type, reference, added, value,
 * the receipt's state — then **Current assignment** while the asset is out
 * (who, on what, since when and by whom, the state it left in, for how long,
 * the value at issue) or **Where it is** when it is not.
 */
export function InventoryAssetRail({
  asset,
  stint,
  facts,
}: {
  asset: InventoryAssetRead;
  /** The open stint from the history, when the asset is out — the unit's number once the asset names none. */
  stint: AssetAssignmentRead | null;
  /** The open stint as the asset itself tells it (`openStintFacts`). */
  facts: OpenStintFacts | null;
}) {
  const status = inventoryAssetStatusPresentation(asset.status);
  const receipt = signaturePresentation(facts?.receipt);
  const condition = conditionLabel(facts?.conditionOut);
  const unit = asset.truck
    ? { href: `/fleet/trucks/${asset.truck.uuid}`, label: asset.truck.truck_number || "Truck" }
    : asset.trailer
      ? {
          href: `/fleet/trailers/${asset.trailer.uuid}`,
          label: asset.trailer.trailer_number || "Trailer",
        }
      : null;
  const driver = asset.responsible_driver ?? stint?.responsible_driver ?? null;

  return (
    <div className="flex flex-col gap-1 xl:min-h-full">
      {/* Its own boundary: the picture reads the file store, the cards the asset. */}
      <ReportingBoundary
        name="inventory-asset-photo"
        variant="compact"
        fallbackClassName="h-[140px]"
      >
        <InventoryAssetPhoto assetUuid={asset.uuid} assetName={asset.name} />
      </ReportingBoundary>
      <DetailSideCard
        title="Asset info"
        divider={false}
        action={<Pill label={status.label} color={status.color} />}
      >
        <Box>
          <Row label="Name">{asset.name}</Row>
          <Row label="Type">{asset.asset_type.name}</Row>
          <Row label="Reference">{asset.reference || <Empty />}</Row>
          <Row label="Added">{formatDate(asset.created_at)}</Row>
          <Row label="Value">{asset.amount ? formatAmount(asset.amount) : <Empty />}</Row>
          <Row label="Receipt">
            {receipt ? <Pill label={receipt.label} color={receipt.color} /> : <Empty />}
          </Row>
        </Box>
      </DetailSideCard>

      {asset.status === "in_use" ? (
        <DetailSideCard title="Current assignment" divider={false} className="xl:flex-1">
          <Box>
            <Row label="Responsible">
              {driver ? (
                <ScopedLink href={`/hr/drivers/${driver.uuid}`} className={linkClass}>
                  {driver.name || "Driver"}
                </ScopedLink>
              ) : (
                <span className="text-accent-orange">No driver</span>
              )}
            </Row>
            <Row label="On">
              {unit ? (
                <ScopedLink href={unit.href} className={linkClass}>
                  {unit.label}
                </ScopedLink>
              ) : (
                (stint && stintUnitNumber(stint)) || <Empty />
              )}
            </Row>
            <Row label="Given out">
              {facts ? (
                <TruncatedText>
                  {formatDate(facts.startedOn)}
                  {facts.startedBy ? ` by ${facts.startedBy}` : ""}
                </TruncatedText>
              ) : (
                <Empty />
              )}
            </Row>
            <Row label="Condition">{condition ?? <Empty />}</Row>
            <Row label="Out for">{facts ? outForLabel(facts.startedOn) : <Empty />}</Row>
            <Row label="Value at issue">
              {asset.amount ? formatAmount(asset.amount) : <Empty />}
            </Row>
          </Box>
        </DetailSideCard>
      ) : (
        <DetailSideCard title="Where it is" divider={false} className="xl:flex-1">
          <Box>
            <Row label="Warehouse">{asset.site?.name || <Empty />}</Row>
            <Row label="Company">
              {asset.company?.name || <span className="text-label-tertiary">Stock / Org</span>}
            </Row>
            {asset.note ? <Row label="Note">{asset.note}</Row> : null}
          </Box>
        </DetailSideCard>
      )}
    </div>
  );
}
