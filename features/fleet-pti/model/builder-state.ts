/**
 * Client-side draft model for the template builder. Steps carry a stable local
 * `id` (server uuid or generated) so dnd-kit can key/reorder them; on save the
 * whole draft is flattened into the create/update DTOs (bulk save).
 */
import type {
  PTIStepAppliesTo,
  PTIStepResponseType,
  PTITemplateRead,
  PTITemplateStepCreate,
  PTITemplateUpdate,
} from "./types";

export interface DraftStep {
  id: string;
  label: string;
  description: string;
  applies_to: PTIStepAppliesTo;
  response_type: PTIStepResponseType;
  is_required: boolean;
  min_photos: number;
  max_photos: number;
  example_image_urls: string[];
}

export interface DraftTemplate {
  name: string;
  description: string;
  is_active: boolean;
  steps: DraftStep[];
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `draft-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

export function emptyDraftTemplate(): DraftTemplate {
  return { name: "", description: "", is_active: true, steps: [] };
}

export function emptyDraftStep(): DraftStep {
  return {
    id: newId(),
    label: "",
    description: "",
    applies_to: "truck",
    response_type: "photo",
    is_required: true,
    min_photos: 0,
    max_photos: 0,
    example_image_urls: [],
  };
}

export function templateToDraft(template: PTITemplateRead): DraftTemplate {
  const steps = [...(template.steps ?? [])]
    .sort((a, b) => a.order - b.order)
    .map<DraftStep>((s) => ({
      id: s.uuid,
      label: s.label,
      description: s.description ?? "",
      applies_to: s.applies_to,
      response_type: s.response_type,
      is_required: s.is_required,
      min_photos: s.min_photos,
      max_photos: s.max_photos,
      example_image_urls: s.example_image_urls ?? [],
    }));
  return {
    name: template.name,
    description: template.description ?? "",
    is_active: template.is_active,
    steps,
  };
}

function draftStepToCreate(step: DraftStep, index: number): PTITemplateStepCreate {
  return {
    label: step.label,
    description: step.description.trim() ? step.description.trim() : null,
    order: index,
    applies_to: step.applies_to,
    response_type: step.response_type,
    is_required: step.is_required,
    min_photos: step.min_photos,
    max_photos: step.max_photos,
    example_image_urls: step.example_image_urls,
  };
}

export function draftToUpdate(draft: DraftTemplate): PTITemplateUpdate {
  return {
    name: draft.name.trim(),
    description: draft.description.trim() ? draft.description.trim() : null,
    is_active: draft.is_active,
    steps: draft.steps.map(draftStepToCreate),
  };
}

/**
 * Canonical serialization for change detection. Excludes client-only step `id`s
 * (the meaningful change is the ordered field content, not the local key).
 */
function serializeDraft(draft: DraftTemplate): string {
  return JSON.stringify({
    name: draft.name,
    description: draft.description,
    is_active: draft.is_active,
    steps: draft.steps.map((s) => ({
      label: s.label,
      description: s.description,
      applies_to: s.applies_to,
      response_type: s.response_type,
      is_required: s.is_required,
      min_photos: s.min_photos,
      max_photos: s.max_photos,
      example_image_urls: s.example_image_urls,
    })),
  });
}

export function draftsEqual(a: DraftTemplate, b: DraftTemplate): boolean {
  return serializeDraft(a) === serializeDraft(b);
}
