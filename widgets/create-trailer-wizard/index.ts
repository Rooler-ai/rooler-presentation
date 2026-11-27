/**
 * Add-trailer wizard — the multi-step create flow behind Fleet > Trailers >
 * "Add Trailer" (Figma 2033:163358).
 *
 * A widget, not a feature: the steps compose `features/trailers` (the trailer
 * itself) with `features/files` / `features/compliance` (its documents, via
 * `widgets/entity-documents-step`), and a feature may not import a sibling.
 */
export { CreateTrailerWizard } from "./ui/create-trailer-wizard";
export {
  TRAILER_WIZARD_STEPS,
  isTrailerWizardStep,
  trailerWizardStepIndex,
  type TrailerWizardStep,
} from "./model/wizard-steps";
