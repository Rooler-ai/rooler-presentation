"use client";

import { Suspense } from "react";

import { HiringScheduleBoard, HiringScheduleRangeControl } from "@/features/hr-hiring-schedule";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";

/**
 * HR › Hiring schedule — a 55px title header (the window picker on its right) over
 * the agenda of every case's orientations and road tests, edge to edge like every
 * section list.
 */
export default function HiringSchedulePage() {
  return (
    <Suspense fallback={null}>
      <SectionPage>
        <SectionPageHeader
          title="Hiring schedule"
          description="Orientations and road tests across every hiring case"
          actions={<HiringScheduleRangeControl />}
        />
        <div className="flex min-h-0 flex-1 flex-col px-4 pt-4 pb-6">
          <HiringScheduleBoard />
        </div>
      </SectionPage>
    </Suspense>
  );
}
