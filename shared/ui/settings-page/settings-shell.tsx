"use client";

import { useState, type FormEvent, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { ScrollArea } from "@/shared/ui/components/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconLock01 } from "@/shared/ui/icons";
import { ScopedLink } from "@/shared/ui/scoped-link";
import { SearchField } from "@/shared/ui/search-field";
import { useScopedRouter } from "@/shared/ui/use-scoped-router";

import { filterSettingsNav, type SettingsNavSection } from "./settings-nav";

/** Section caption over each group of rail links (Figma 3495:47642 — 26px row, `label/tertiaryLabel`). */
const NAV_SECTION_TITLE_CLASS =
  "flex h-[26px] items-center pl-3 pr-2 text-sm leading-[22px] font-medium text-label-tertiary";

/** The lock glyph with the hint as its accessible name and tooltip. */
const LockedHint = ({ hint, active }: { hint: string; active: boolean }) => (
  <span role="img" aria-label={hint} title={hint} className="ml-auto flex shrink-0">
    <IconLock01 className={cn("size-4", active ? "text-current" : "text-label-tertiary")} />
  </span>
);

export type SettingsRailProps = {
  /** The sections this member may read, in nav order. */
  sections: readonly SettingsNavSection[];
  /** The page on screen. */
  activeSlug: string | undefined;
  /** App-relative root of the pages (`/company-settings`, `/settings`). */
  baseHref: string;
  /** Accessible name of the `<nav>`. */
  navLabel: string;
};

/**
 * A settings rail: the titled sections of settings pages under a search box.
 * Typing narrows the list to the pages (or the whole section) the query names;
 * Enter opens the first of them, and opening a page clears the box.
 */
export const SettingsRail = ({ sections, activeSlug, baseHref, navLabel }: SettingsRailProps) => {
  const router = useScopedRouter();
  const [query, setQuery] = useState("");
  const searching = query.trim().length > 0;
  const shown = filterSettingsNav(sections, query);

  const clearQuery = () => setQuery("");

  const openFirstMatch = (event: FormEvent) => {
    event.preventDefault();
    const first = searching ? shown[0]?.items[0] : undefined;
    if (!first) return;
    router.push(`${baseHref}/${first.slug}`);
    clearQuery();
  };

  return (
    <aside className="hidden min-h-0 w-[246px] shrink-0 border-r border-line bg-surface sm:flex sm:flex-col">
      <form role="search" onSubmit={openFirstMatch} className="shrink-0 px-4 pt-3">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Search settings"
          aria-label="Search settings"
        />
      </form>
      <ScrollArea className="min-h-0 flex-1">
        <nav aria-label={navLabel} className="flex flex-col gap-1.5 px-4 py-3">
          {shown.map((section, index) => (
            <div
              key={section.title}
              className={cn("flex flex-col", index > 0 && "border-t border-line pt-1.5")}
            >
              <h2 className={NAV_SECTION_TITLE_CLASS}>{section.title}</h2>
              {section.items.map((item) => {
                const IconComponent = item.icon;
                const isActive = activeSlug === item.slug;
                return (
                  <ScopedLink
                    key={item.slug}
                    href={`${baseHref}/${item.slug}`}
                    prefetch={false}
                    scroll={false}
                    onClick={clearQuery}
                    className={cn(
                      "flex h-9 w-full cursor-pointer items-center gap-2 rounded-xl pl-3 pr-2 text-sm leading-5 font-medium transition-colors",
                      "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background",
                      isActive
                        ? "bg-primary text-white"
                        : "text-label-secondary hover:bg-surface-secondary",
                    )}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <IconComponent className="size-5 shrink-0" aria-hidden />
                    {item.label}
                    {item.lockedHint ? (
                      <LockedHint hint={item.lockedHint} active={isActive} />
                    ) : null}
                  </ScopedLink>
                );
              })}
            </div>
          ))}
          {shown.length === 0 ? (
            <p className="px-3 py-2 text-sm text-label-tertiary">
              No settings match “{query.trim()}”.
            </p>
          ) : null}
        </nav>
      </ScrollArea>
    </aside>
  );
};

export type SettingsShellProps = {
  /** The area's name in the 55px header ("Administration", "Account settings"). */
  title: ReactNode;
  sections: readonly SettingsNavSection[];
  activeSlug: string | undefined;
  baseHref: string;
  /** Accessible name of the rail's `<nav>` and the narrow-screen picker. */
  navLabel: string;
  /** Classes for the content pane (it has no padding of its own). */
  contentClassName?: string;
  children: ReactNode;
};

/**
 * The frame of a settings area (Figma 3019:80357): a 55px header with the
 * area's name, the rail of titled sections on the left (a picker on a narrow
 * screen) and the content pane. Rail and pane scroll on their own. Full-bleed —
 * it escapes the tenant shell's padding; each page pads itself (the settings
 * page column, `flex min-h-full flex-col gap-3 px-4 pt-4`) unless the caller
 * pads the pane with `contentClassName`.
 */
export const SettingsShell = ({
  title,
  sections,
  activeSlug,
  baseHref,
  navLabel,
  contentClassName,
  children,
}: SettingsShellProps) => {
  const router = useScopedRouter();
  const slugs = sections.flatMap((section) => section.items.map((item) => item.slug));

  const handleSectionChange = (value: string) => {
    if (!slugs.includes(value)) return;
    router.push(`${baseHref}/${value}`);
  };

  return (
    // Full-bleed: escape TenantShell's padding (same trick as /fuel/cards) so the
    // header, nav rail and content pane run edge to edge.
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="flex h-[55px] shrink-0 items-center border-b border-line bg-surface px-4">
        <h1 className="text-xl leading-8 font-medium text-label">{title}</h1>
      </header>

      <div className="border-b border-line bg-surface px-4 py-3 sm:hidden">
        <Select value={activeSlug ?? ""} onValueChange={handleSectionChange}>
          <SelectTrigger className="w-full" aria-label={navLabel}>
            <SelectValue placeholder="Select section" />
          </SelectTrigger>
          <SelectContent>
            {sections.map((section) => (
              <SelectGroup key={section.title}>
                <SelectLabel className="text-label-tertiary">{section.title}</SelectLabel>
                {section.items.map((item) => {
                  const IconComponent = item.icon;
                  return (
                    <SelectItem
                      key={item.slug}
                      value={item.slug}
                      className="data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
                    >
                      <span className="flex items-center gap-2">
                        <IconComponent className="size-4" aria-hidden />
                        {item.label}
                        {item.lockedHint ? (
                          <span className="text-label-tertiary">· {item.lockedHint}</span>
                        ) : null}
                      </span>
                    </SelectItem>
                  );
                })}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/*
        The rail and the content pane are independent scroll containers: the row
        is height-bounded by the tenant shell, so `min-h-0` lets the rail scroll on
        its own once the list outgrows the viewport, instead of pushing the page down.
      */}
      <div className="flex min-h-0 flex-1">
        <SettingsRail
          sections={sections}
          activeSlug={activeSlug}
          baseHref={baseHref}
          navLabel={navLabel}
        />
        {/*
          The pane owns the scroll so tall pages are not clipped by the tenant
          shell's `overflow-hidden`; `DataGridTable autoHeight` still shrinks into it.
        */}
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col overflow-y-auto bg-surface",
            contentClassName,
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
};
