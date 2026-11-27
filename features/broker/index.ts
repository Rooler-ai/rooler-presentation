/**
 * Broker feature — public API.
 * Import from `@/features/broker` only; avoid deep imports.
 */
export { BrokersTable, type BrokersTableProps } from "./ui/brokers-table";
export { CreateContactForm, type CreateContactFormProps } from "@/shared/ui/create-contact-form";
export { BrokerDetailPageView, type BrokerDetailPageViewProps } from "./ui/detail-page";
export {
  useInfiniteBrokersQuery,
  useBrokersQuery,
  useBrokerDetailQuery,
  useCreateBrokerMutation,
  useUpdateBrokerMutation,
  type BrokersQueryParams,
} from "./hooks";
export { brokerApi, brokerKeys } from "./api";
export { mapApiBrokerToRow, type BrokerRow } from "./model";
export { BROKER_EXPORT_COLUMNS } from "./lib/export-columns";
