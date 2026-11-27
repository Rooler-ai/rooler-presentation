/**
 * Broker entity — read primitives + CreateBrokerForm + mutation hooks shared
 * across features. Brokers table, detail view, and export columns stay in
 * `features/broker`.
 */
export {
  CreateBrokerForm,
  type CreateBrokerFormProps,
  CreateBrokerModal,
  type CreateBrokerModalProps,
  createBrokerFormValuesToRequest,
} from "./ui/create-broker-form";

export {
  useInfiniteBrokersQuery,
  useBrokersQuery,
  type BrokersQueryParams,
} from "./hooks/use-brokers-query";
export { useBrokerDetailQuery } from "./hooks/use-broker-detail-query";
export { useCreateBrokerMutation, useUpdateBrokerMutation } from "./hooks/use-broker-mutations";

export { brokerApi, type BrokersListParams } from "./api/broker";
export { setDuplicateBrokerError } from "./lib/duplicate-broker-error";
export { brokerKeys } from "./api/query-keys";

export { mapApiBrokerToRow, type BrokerRow } from "./model/broker";
export * from "./model/status-config";
