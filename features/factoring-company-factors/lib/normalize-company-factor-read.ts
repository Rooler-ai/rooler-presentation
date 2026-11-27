import type { CompanyFactorRead } from "@/shared/api/generated/models";
import { API_CONFIG } from "@/shared/config";

const apiOrigin = API_CONFIG.BASE_URL.replace(/\/$/, "");

const toAbsoluteAssetUrl = (url: string | null): string | null => {
  if (url === null || url === "") return null;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("/") && apiOrigin.length > 0) return `${apiOrigin}${url}`;
  return url;
};

type LooseFactor = Record<string, unknown>;

const pickLogoStampUrls = (
  obj: LooseFactor,
): Pick<CompanyFactorRead, "logo_url" | "stamp_url"> => {
  const logoRaw = obj.logo_url ?? obj.logoUrl;
  const stampRaw = obj.stamp_url ?? obj.stampUrl;
  const logo =
    typeof logoRaw === "string" && logoRaw.trim() !== "" ? logoRaw.trim() : null;
  const stamp =
    typeof stampRaw === "string" && stampRaw.trim() !== "" ? stampRaw.trim() : null;
  return {
    logo_url: toAbsoluteAssetUrl(logo),
    stamp_url: toAbsoluteAssetUrl(stamp),
  };
};

/**
 * Приводит ответ бэкенда к `CompanyFactorRead`: unwrap `{ factor }`, camelCase URL, абсолютный URL для путей от корня API.
 */
export const normalizeCompanyFactorRead = (raw: unknown): CompanyFactorRead => {
  if (!raw || typeof raw !== "object") {
    throw new Error("Company factor payload must be an object");
  }
  const root = raw as LooseFactor;
  const nested: LooseFactor =
    root.factor !== null &&
    typeof root.factor === "object" &&
    "uuid" in (root.factor as object)
      ? (root.factor as LooseFactor)
      : root;

  const urls = pickLogoStampUrls(nested);
  const base = nested as unknown as CompanyFactorRead;

  return {
    ...base,
    logo_url: urls.logo_url,
    stamp_url: urls.stamp_url,
  };
};
