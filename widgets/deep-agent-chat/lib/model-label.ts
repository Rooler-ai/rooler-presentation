import { capitalize } from "@/shared/lib/format";

/**
 * The short name of a model id for the composer pill — `~deepseek/deepseek-v4-flash-latest`
 * reads "Flash", as in the design. The backend only sends ids (no display names), so this
 * drops what repeats or says nothing to a user: the vendor, version tags and "latest".
 * Falls back to the last path segment when nothing is left.
 */
const NOISE = /^(latest|preview|v\d+(\.\d+)*|\d+(\.\d+)*|\d{4}-?\d{2}-?\d{2})$/i;

export function modelLabel(modelId: string): string {
  const cleaned = modelId.trim().replace(/^~/, "");
  const [vendor = "", ...rest] = cleaned.split("/");
  const name = rest.length ? rest.join("/") : vendor;
  const vendorWord = rest.length ? vendor.toLowerCase() : "";
  const words = name
    .split(/[-_\s/]+/)
    .filter((w) => w && w.toLowerCase() !== vendorWord && !NOISE.test(w));
  const label = words.map((w) => capitalize(w)).join(" ");
  return label || name || modelId;
}
