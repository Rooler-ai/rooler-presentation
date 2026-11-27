"use client";

import { useQuery } from "@tanstack/react-query";

import { sopApi, sopKeys, type SopLinkTargetType } from "@/entities/sop";
import { eSignListEsignTemplates } from "@/shared/api/generated/e-sign/e-sign";
import { fleetBindersListDocumentTypes } from "@/shared/api/generated/fleet-binders/fleet-binders";
import { fleetPtiListPtiTemplates } from "@/shared/api/generated/fleet-pti/fleet-pti";
import { hrOffboardingTemplatesListOffboardingTemplatesRoute } from "@/shared/api/generated/hr-offboarding-templates/hr-offboarding-templates";
import { hrOnboardingTemplatesListOnboardingTemplates } from "@/shared/api/generated/hr-onboarding-templates/hr-onboarding-templates";
import { settingsSafetyTrainingListTrainingLessons } from "@/shared/api/generated/settings-—-safety-training/settings-—-safety-training";
import { fetchAllPages } from "@/shared/api/pagination";
import { PERMISSIONS, usePermissions, type Permission } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

/** One pickable target: its uuid (or, for a binder document type, its key) and its name. */
export interface SopLinkTargetOption {
  value: string;
  label: string;
}

/** The target types picked from a list; a regulation is typed in. */
export type SopPickedTargetType = Exclude<SopLinkTargetType, "regulation">;

const byLabel = (a: SopLinkTargetOption, b: SopLinkTargetOption) => a.label.localeCompare(b.label);

/**
 * Each list, with the permission its endpoint asks for (any of them). The
 * lists are read as they stand in the selection; an inactive template is
 * still listed only when the endpoint lists it.
 */
const TARGET_SOURCES: Record<
  SopPickedTargetType,
  { permissions: readonly Permission[]; load: () => Promise<SopLinkTargetOption[]> }
> = {
  training_lesson: {
    permissions: [PERMISSIONS.TRAINING_MANAGE, PERMISSIONS.SAFETY_EVENT_READ],
    load: async () =>
      (await settingsSafetyTrainingListTrainingLessons()).map((lesson) => ({
        value: lesson.uuid,
        label: lesson.title,
      })),
  },
  pti_template: {
    permissions: [PERMISSIONS.PTI_READ],
    load: async () =>
      (await fleetPtiListPtiTemplates()).map((t) => ({ value: t.uuid, label: t.name })),
  },
  signature_template: {
    permissions: [PERMISSIONS.SIGNATURE_READ],
    load: async () =>
      (await eSignListEsignTemplates()).map((t) => ({ value: t.uuid, label: t.name })),
  },
  onboarding_template: {
    permissions: [PERMISSIONS.ONBOARDING_TEMPLATE_READ],
    load: async () =>
      (
        await fetchAllPages((pagination) =>
          hrOnboardingTemplatesListOnboardingTemplates({ sort: "name:asc", ...pagination }),
        )
      ).map((t) => ({ value: t.uuid, label: t.name })),
  },
  offboarding_template: {
    permissions: [PERMISSIONS.OFFBOARDING_TEMPLATE_READ],
    load: async () =>
      (
        await fetchAllPages((pagination) =>
          hrOffboardingTemplatesListOffboardingTemplatesRoute({ sort: "name:asc", ...pagination }),
        )
      ).map((t) => ({ value: t.uuid, label: t.name })),
  },
  sop: {
    permissions: [PERMISSIONS.DEPARTMENT_READ],
    load: async () =>
      (await fetchAllPages((pagination) => sopApi.list({ sort: "title:asc", ...pagination }))).map(
        (sop) => ({ value: sop.uuid, label: sop.title }),
      ),
  },
  binder_document_type: {
    permissions: [PERMISSIONS.TRUCK_READ],
    load: async () =>
      (await fleetBindersListDocumentTypes()).map((t) => ({ value: t.key, label: t.name })),
  },
};

/** The picked target types this person may list (the others are left out of the editor). */
export function useSopLinkTargetTypesAllowed(): ReadonlySet<SopPickedTargetType> {
  const permissions = usePermissions();
  const allowed = new Set<SopPickedTargetType>();
  for (const [type, source] of Object.entries(TARGET_SOURCES) as [
    SopPickedTargetType,
    (typeof TARGET_SOURCES)[SopPickedTargetType],
  ][]) {
    if (source.permissions.some((permission) => permissions?.includes(permission))) {
      allowed.add(type);
    }
  }
  return allowed;
}

/**
 * The options for one target type, read when the Related editor first needs
 * them (sorted by name). Org-wide for SOPs, templates and binder types; the
 * company-owned lists (lessons, PTI and e-sign templates) as the selection
 * reads them — the e-sign list asks for one company.
 */
export function useSopLinkTargetOptions(type: SopPickedTargetType | null, enabled = true) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: sopKeys.sub(scopeKey, "link-targets", type ?? ""),
    queryFn: async () => (await TARGET_SOURCES[type as SopPickedTargetType].load()).sort(byLabel),
    enabled: Boolean(scopeKey) && Boolean(type) && enabled,
    staleTime: 60_000,
  });
}
