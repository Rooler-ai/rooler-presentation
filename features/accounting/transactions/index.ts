/**
 * Accounting — ledger transactions.
 * Import from `@features/accounting/transactions` only; avoid deep imports.
 */
export { transactionKeys } from "./api/query-keys";
export {
  useCreateTransactionMutation,
  useInfiniteTransactionsQuery,
  type TransactionsQueryParams,
  useTransactionCategoriesQuery,
  type CategoryOption,
} from "./hooks";
export {
  transactionFormSchema,
  transactionDefaultValues,
  transactionFormValuesToCreate,
  DIRECTION_LABELS,
  DIRECTION_VALUES,
  type TransactionFormValues,
} from "./lib/transaction-form.schema";
export {
  TransactionForm,
  type TransactionFormProps,
  TransactionsTable,
  TransactionFormDialog,
  type TransactionFormDialogProps,
} from "./ui";
