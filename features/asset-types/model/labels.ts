import { AssetVehicleKind } from "@/shared/api/generated/models";

export const ASSET_VEHICLE_KIND_LABELS: Record<AssetVehicleKind, string> = {
  [AssetVehicleKind.truck]: "Trucks only",
  [AssetVehicleKind.trailer]: "Trailers only",
  [AssetVehicleKind.both]: "Trucks & trailers",
};
