/**
 * E-sign document editor — the page behind Settings › Documents: the typed
 * editor (Tiptap, field chips, live preview, save), the IRS read-only view and
 * the shell / queries the route uses to dispatch by `source`.
 * Docs: docs/guides/esign/handoff.md "Writing a document".
 */
export { esignFormKeys } from "./api/form-keys";
export { fetchEsignFormPdf } from "./api/form-pdf";
export { useEsignFormPdfQuery, useEsignFormQuery } from "./hooks/use-esign-form";
export {
  EsignDocumentShell,
  EsignDocumentTitle,
  type EsignDocumentShellProps,
} from "./ui/esign-document-shell";
export { EsignIrsFormView } from "./ui/esign-irs-form-view";
export { EsignTypedFormPage } from "./ui/esign-typed-form-page";
