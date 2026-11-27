import type { FuelCardRead } from "@/shared/api/generated/models";
import { formatDate, titleCase } from "@/shared/lib/format";
import type { InfoGridItem } from "@/shared/ui";

import { FUEL_CARD_NETWORK_LABELS } from "../model/labels";

/**
 * An assigned fuel card as `InfoGrid` rows — the single source shared by every
 * "Card info" surface (the driver page's Main and Fuel tabs, the truck page's
 * Fuel & Toll rail), so they never drift apart. Handles a missing card (every
 * value renders `---`).
 */
export const fuelCardItems = (card: FuelCardRead | null | undefined): InfoGridItem[] => [
  { label: "Card number", value: card?.card_number },
  { label: "Network", value: card ? FUEL_CARD_NETWORK_LABELS[card.network] : null },
  { label: "Nickname", value: card?.nickname, span: "full" },
  { label: "Hand the card to", value: card?.assigned_to ? titleCase(card.assigned_to) : null },
  { label: "Holding it since", value: card ? formatDate(card.updated_at) : null },
  { label: "Driver", value: card?.current_driver?.full_name, span: "full" },
  { label: "Billable", value: card ? (card.billable ? "True" : "False") : null },
  { label: "Auto calculate", value: card ? (card.auto_calculate ? "True" : "False") : null },
];
