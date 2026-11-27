import type { BrokerRead as ApiBroker } from "@/shared/api/generated/models";
import { capitalize } from "@/shared/lib/format";

export interface BrokerRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  websiteUrl: string;
  address: string;
  mcNumber: string;
  creditScore: number;
  status: string;
  warnings: number;
}

export function mapApiBrokerToRow(broker: ApiBroker): BrokerRow {
  const formatStatus = (s: string) =>
    s
      .split("_")
      .map((w) => capitalize(w))
      .join(" ");

  const addressParts = [
    broker.address_line1,
    broker.address_line2,
    broker.city,
    broker.state,
    broker.postal_code,
  ].filter(Boolean);

  return {
    id: broker.uuid,
    name: broker.name,
    email: broker.email ?? "",
    phone: broker.phone ?? "",
    websiteUrl: broker.website_url ?? "",
    address: addressParts.join(", "),
    mcNumber: broker.mc_number ?? "",
    creditScore: broker.credit_score ?? 0,
    status: formatStatus(broker.status ?? ""),
    warnings: broker.warnings ? Object.keys(broker.warnings).length : 0,
  };
}
