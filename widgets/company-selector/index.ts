/**
 * Company selector — the sidebar's multi-select of the organization's
 * companies, writing `?company=`. Import from `@/widgets/company-selector`
 * only; the pure helpers are exported for other pickers that summarise a
 * `CompanySelection` the same way.
 */
export { CompanySelector, type CompanySelectorProps } from "./ui/company-selector";
export {
  ALL_COMPANIES_LABEL,
  sidebarSelectionLabel,
  summarizeSelection,
  type SelectionSummary,
  type SelectorCompany,
} from "./lib/selection-label";
