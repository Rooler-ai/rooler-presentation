import type { CompanySummary } from "@/shared/api/generated/models";
import type { ChannelContext } from "@/shared/realtime/event-bus";

/**
 * The company a row built from an EDI event belongs to. The
 * `edi:company-{id}` payloads name no company, so it is the CHANNEL's company
 * (`ctx.id`, the realtime handler contract) — under several selected companies
 * each event lands in the cross-company list with its own company, not the
 * page's. The name comes from the accessible companies; an id they do not
 * list yet keeps an empty name, which `CompanyBadge` fills from `me.companies`.
 * `null` for a channel that names no company (an unparseable name): the
 * caller then invalidates instead of inserting a row with a made-up company.
 */
export function ediEventCompany(
  ctx: Pick<ChannelContext, "scope" | "id"> | undefined,
  accessible: readonly { readonly uuid: string; readonly name?: string | null }[] | undefined,
): CompanySummary | null {
  if (ctx?.scope !== "company" || !ctx.id) return null;
  const id = ctx.id.toLowerCase();
  const known = accessible?.find((company) => company.uuid.toLowerCase() === id);
  return known ? { uuid: known.uuid, name: known.name ?? "" } : { uuid: ctx.id, name: "" };
}
