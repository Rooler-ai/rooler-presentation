"use client";

import React, { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { ScrollNav } from "@/shared/ui/components/scroll-nav";
import { Separator } from "@/shared/ui/components/separator";
import { type DetailViewSection } from "@/shared/types/detail-view";
import { DETAIL_VIEW_LAYOUT_SLOT_SECTION_IDS } from "@/shared/types/detail-view-layout-slots";
import { useDetailViewSectionObserver } from "@/shared/hooks/use-detail-view-section-observer";
import { useDetailNavVisible } from "./detail-nav-visibility-context";
import { cn } from "@/shared/lib/cn";

export interface DetailViewLayoutProps {
  /** Omit (or pass `null`) when the host already renders a title — e.g. a
   *  detail *page* whose own header carries the entity name. */
  header?: React.ReactNode;
  sections: DetailViewSection[];
  topContent?: React.ReactNode;

  // Standard slots to simplify feature implementation
  complianceSlot?: React.ReactNode;
  loadsSlot?: React.ReactNode;
  filesSlot?: React.ReactNode;
  /** After `filesSlot`: combined Notes+Activity UI. */
  notesActivitySlot?: React.ReactNode;
}

export function DetailViewLayout({
  header,
  sections: customSections,
  topContent,
  complianceSlot,
  loadsSlot,
  filesSlot,
  notesActivitySlot,
}: DetailViewLayoutProps) {
  const [activeSection, setActiveSection] = useState<string>("");
  const suppressSpyUntilRef = useRef(0);
  const navVisible = useDetailNavVisible();

  // Merge custom sections with standard slots
  const sections = useMemo(() => {
    const all: DetailViewSection[] = [...customSections];

    if (complianceSlot) {
      all.push({
        id: DETAIL_VIEW_LAYOUT_SLOT_SECTION_IDS.compliance,
        label: "Compliance",
        content: complianceSlot,
      });
    }

    if (loadsSlot) {
      all.push({
        id: DETAIL_VIEW_LAYOUT_SLOT_SECTION_IDS.loads,
        label: "Loads",
        content: loadsSlot,
      });
    }

    if (filesSlot) {
      all.push({
        id: DETAIL_VIEW_LAYOUT_SLOT_SECTION_IDS.files,
        label: "Files & Documents",
        content: filesSlot,
      });
    }

    if (notesActivitySlot) {
      all.push({
        id: DETAIL_VIEW_LAYOUT_SLOT_SECTION_IDS.notes,
        label: "Notes & Activity",
        content: notesActivitySlot,
      });
    }

    return all;
  }, [customSections, complianceSlot, loadsSlot, filesSlot, notesActivitySlot]);

  const sectionIdsKey = useMemo(() => sections.map((s) => s.id).join("\u0001"), [sections]);

  // Активная секция: первая по умолчанию; при смене набора id — сброс, если текущей уже нет
  useEffect(() => {
    const ids = sectionIdsKey.length ? sectionIdsKey.split("\u0001") : [];
    if (ids.length === 0) {
      setActiveSection("");
      return;
    }
    setActiveSection((prev) => (prev && ids.includes(prev) ? prev : ids[0]!));
  }, [sectionIdsKey]);

  // Navigation Items
  const navItems = useMemo(() => sections.map((s) => ({ id: s.id, label: s.label })), [sections]);

  const sectionIds = useMemo(() => sections.map((s) => s.id), [sections]);

  useDetailViewSectionObserver({
    sectionIds,
    onActiveSectionId: setActiveSection,
    suppressSpyUntilRef,
  });

  const handleSectionChange = useCallback((id: string) => {
    suppressSpyUntilRef.current = Date.now() + 700;
    setActiveSection(id);
  }, []);

  return (
    <div className="flex h-full w-full">
      <div className="flex-1 min-w-0 p-4 space-y-4">
        {topContent}
        {header ? (
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">{header}</div>
          </div>
        ) : null}

        {/* Sections */}
        <div className="space-y-8">
          {sections.map((section, index) => (
            <React.Fragment key={section.id}>
              {index > 0 && <Separator />}
              <div id={section.id} className="scroll-mt-6">
                {section.content}
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Navigation sidebar (desktop) — slides in/out with the nav toggle */}
      <div
        className={cn(
          "hidden md:block sticky top-0 h-screen shrink-0 overflow-hidden border-l",
          "transition-[width] duration-400 ease-in-out",
          navVisible ? "w-64" : "w-0 border-l-0",
        )}
        aria-hidden={!navVisible}
      >
        <div className="w-64 p-4 h-full overflow-y-auto">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
            Quick Navigation
          </h3>
          <ScrollNav
            sections={navItems}
            activeSection={activeSection}
            onSectionChange={handleSectionChange}
          />
        </div>
      </div>
    </div>
  );
}
