import type { CoDriverSummary, DriverUserSummary } from "@/shared/api/generated/models";

type DriverUserLike = Pick<DriverUserSummary, "first_name" | "last_name">;

export const formatDriverUserName = (user?: DriverUserLike | null): string => {
  if (!user) return "";
  return `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();
};

export const getCoDriverUuidFromEmbed = (embed?: CoDriverSummary | null): string | null => {
  const id = embed?.co_driver_uuid?.trim();
  return id || null;
};

export const getCoDriverDriverUuid = (driver: {
  co_driver?: CoDriverSummary | null;
}): string | null => getCoDriverUuidFromEmbed(driver.co_driver);

export const getCoDriverUser = (driver: {
  co_driver?: CoDriverSummary | null;
}): DriverUserSummary | null => driver.co_driver?.user ?? null;

export const formatCoDriverName = (driver: { co_driver?: CoDriverSummary | null }): string =>
  formatDriverUserName(getCoDriverUser(driver));
