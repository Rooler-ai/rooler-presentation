import { InfoGridCard, type InfoGridItem } from "./info-grid-card";
import { IconPhone } from "./icons";

export interface EntityContactCardProps {
  email?: string | null;
  phone?: string | null;
  /**
   * Omit the prop entirely (not `null`) for an entity with no website field
   * (e.g. Vendor) — the row only renders when the caller actually has one to
   * offer, never as a placeholder "---".
   */
  websiteUrl?: string | null;
  className?: string;
}

/**
 * "Contact" card shared by any detail page that has a flat email/phone(/
 * website) on its own record — first consumers: Broker and Vendor. Same
 * bordered `InfoGridCard` chrome as the truck/work-order detail cards.
 */
export function EntityContactCard({ email, phone, websiteUrl, className }: EntityContactCardProps) {
  const items: InfoGridItem[] = [
    { label: "Email", value: email },
    { label: "Phone", value: phone },
  ];
  if (websiteUrl !== undefined) {
    items.push({ label: "Website", value: websiteUrl });
  }

  return <InfoGridCard icon={IconPhone} title="Contact" items={items} className={className} />;
}
