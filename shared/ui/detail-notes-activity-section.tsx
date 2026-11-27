"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";
import type { NoteOwnerType } from "@/shared/lib/notes";

import { DetailSectionHeading } from "./detail";
import { NotesSection } from "./notes";
import TimelineComponent from "./timeline";

export interface DetailNotesActivitySectionProps {
  ownerUuid: string;
  /** Same owner namespace as notes API / timeline (`loads`, `drivers`, `trucks`, …). */
  ownerType: NoteOwnerType;
  /**
   * When true, skip `DetailSectionHeading` — use inside `DetailViewLayout` `notesActivitySlot`
   * (nav label is the section title).
   */
  hideHeading?: boolean;
}

/** Notes + Activity tabs: standalone entity sections or `DetailViewLayout.notesActivitySlot` (use `hideHeading`). */
export const DetailNotesActivitySection = ({
  ownerUuid,
  ownerType,
  hideHeading = false,
}: DetailNotesActivitySectionProps) => {
  const body = (
    <div className="relative max-h-[600px] overflow-y-auto pr-2">
        <Tabs defaultValue="notes" className="w-full">
          <div className="sticky top-0 z-10 bg-background pb-2">
            <TabsList className="w-full">
              <TabsTrigger value="notes" className="flex-1">
                Notes
              </TabsTrigger>
              <TabsTrigger value="activity" className="flex-1">
                Activity
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="notes" className="mt-4">
            <NotesSection ownerUuid={ownerUuid} ownerType={ownerType} />
          </TabsContent>
          <TabsContent value="activity" className="mt-4">
            <TimelineComponent ownerUuid={ownerUuid} ownerType={ownerType} />
          </TabsContent>
        </Tabs>
    </div>
  );

  if (hideHeading) {
    return body;
  }

  return (
    <div>
      <DetailSectionHeading>Notes & Activity</DetailSectionHeading>
      {body}
    </div>
  );
};
