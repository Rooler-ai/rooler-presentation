"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

import { LazyBoundary, ReportingBoundary } from "@/shared/ui/error-boundary";

import type { CarrierSectionKey, CarrierSectionProps } from "../model/sections";
import { SectionSkeleton } from "./common/section-skeleton";

const loading = () => <SectionSkeleton />;

/**
 * One lazy chunk per section — the map (Mapbox) and the charts (Recharts) stay
 * out of the tab's first load, and only the open section's code is fetched.
 * Section components live under `ui/<group>/`; their owners edit those files,
 * never this registry.
 */
const SECTION_COMPONENTS: Record<CarrierSectionKey, ComponentType<CarrierSectionProps>> = {
  overview: dynamic(() => import("./overview/overview-section").then((m) => m.OverviewSection), {
    loading,
  }),
  risk: dynamic(() => import("./overview/risk-section").then((m) => m.RiskSection), { loading }),
  inspections: dynamic(
    () => import("./inspections/inspections-section").then((m) => m.InspectionsSection),
    { loading },
  ),
  crashes: dynamic(() => import("./inspections/crashes-section").then((m) => m.CrashesSection), {
    loading,
  }),
  violations: dynamic(
    () =>
      import("./inspections/violation-categories-section").then(
        (m) => m.ViolationCategoriesSection,
      ),
    { loading },
  ),
  equipment: dynamic(
    () => import("./equipment/equipment-section").then((m) => m.EquipmentSection),
    {
      loading,
    },
  ),
  authority: dynamic(
    () => import("./authority/authority-section").then((m) => m.AuthoritySection),
    {
      loading,
    },
  ),
  insurance: dynamic(
    () => import("./authority/insurance-section").then((m) => m.InsuranceSection),
    {
      loading,
    },
  ),
  associations: dynamic(
    () => import("./authority/associations-section").then((m) => m.AssociationsSection),
    { loading },
  ),
  activity: dynamic(() => import("./activity/activity-section").then((m) => m.ActivitySection), {
    loading,
  }),
  shippers: dynamic(() => import("./activity/shippers-section").then((m) => m.ShippersSection), {
    loading,
  }),
  map: dynamic(
    () => import("./activity/inspection-map-section").then((m) => m.InspectionMapSection),
    { loading, ssr: false },
  ),
};

export interface CarrierSectionRendererProps extends CarrierSectionProps {
  section: CarrierSectionKey;
}

/**
 * The active section, isolated: a chunk that fails to load (deploy skew) gets
 * `LazyBoundary`'s Reload line, a render crash gets `ReportingBoundary`'s panel
 * tagged `boundary=carrier-safety-<section>` — the header and the strip stay up.
 * Keyed by section + carrier so Try again and a carrier switch start clean.
 */
export function CarrierSection({ section, ...props }: CarrierSectionRendererProps) {
  const Section = SECTION_COMPONENTS[section];
  const name = `carrier-safety-${section}`;
  return (
    <LazyBoundary key={`${section}:${props.dotNumber}`} name={name} className="min-h-40">
      <ReportingBoundary name={name} tags={{ widget: "carrier-safety", section }}>
        <Section {...props} />
      </ReportingBoundary>
    </LazyBoundary>
  );
}
