"use client";

import { useEffect, useRef, useState } from "react";
import { Command as CommandPrimitive } from "cmdk";

import { hasAnyFeature, useFeatureAccessLookup } from "@/shared/feature-access";
import { usePermissions, type Permission } from "@/shared/rbac";
import { useSelectedCompanyUuids, useSingleCompanyId } from "@/shared/tenancy";
import { Command, CommandEmpty, CommandItem, CommandList } from "@/shared/ui/components/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { EntitySelect, ShortcutChip, useScopedRouter } from "@/shared/ui";
import { IconPlus } from "@/shared/ui/icons";

import { CREATE_TARGETS, createTargetHref, type CreateDialogKey } from "../model/create-targets";
import { CreateDialogHost } from "./create-dialog-host";

/**
 * All-of check, permissive while `auth/me` is still loading — the same contract
 * `hasAnyPermission` and the route guards keep, so a deep link never flashes an
 * empty top bar. `shared/rbac` only ships an any-of helper; this stays local
 * until a second caller needs it (ADR 0002).
 */
const isAllowed = (granted: string[] | undefined, required: readonly Permission[]): boolean =>
  !granted || required.every((permission) => granted.includes(permission));

/**
 * Global "Create new" menu (Figma 2858:50172 closed / 3844:76090 open) — one
 * place for the app's major creates. A row either navigates to that entity's
 * create page or opens its create dialog/drawer right here, so the user never
 * has to find the entity's own board first.
 *
 * Why a widget: the menu reaches into many feature slices, and the import
 * matrix in docs/architecture.md allows `widgets → features | entities |
 * shared` while forbidding `features → features`. Composing here is what keeps
 * the layer rule intact — no feature learns about another.
 *
 * Rows the viewer has no permission for are dropped, not disabled — the RBAC
 * canon is "no permission → not rendered" (docs/guides/rbac.md). `usePermissions`
 * is read once and the whole list filtered, the way the sidebar and the command
 * palette filter theirs; and when nothing survives, the button goes too, since a
 * menu that opens onto an empty panel is worse than no button.
 */
export function CreateNewMenu() {
  const router = useScopedRouter();
  const permissions = usePermissions();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<CreateDialogKey | null>(null);
  // Several companies selected: which one a company-owned create is for. A
  // hint only — the create page's company field still asks when it is empty,
  // and ignores it once it falls out of the selection.
  const [targetCompany, setTargetCompany] = useState<string | null>(null);
  // The company handed to the dialog just opened (frozen at open: changing the
  // menu's pick later must not move a half-filled form).
  const [dialogCompany, setDialogCompany] = useState<string | null>(null);
  const singleCompanyId = useSingleCompanyId();
  const selectedCompanyUuids = useSelectedCompanyUuids();

  const listRef = useRef<HTMLDivElement>(null);

  /**
   * Every keystroke starts the list from the top. cmdk re-sorts the rows by
   * score by moving DOM nodes, which leaves the list's scroll offset where it
   * was — and it only scrolls the selected row into view when the selection
   * *changes*. So "cont" could put Contact first and still leave it above the
   * visible window, tucked under the search field, until the user scrolled up.
   * A frame later, so it lands after cmdk's own sort + select pass.
   */
  useEffect(() => {
    const frame = requestAnimationFrame(() => listRef.current?.scrollTo({ top: 0 }));
    return () => cancelAnimationFrame(frame);
  }, [query]);

  const featureAccess = useFeatureAccessLookup();
  const targets = CREATE_TARGETS.filter(
    (target) =>
      isAllowed(permissions, target.permissions) &&
      hasAnyFeature(featureAccess, target.requiredFeatures).state === "shown",
  );

  // Asked only when there is a choice to make and a row that would use it.
  const offerCompany = singleCompanyId === null && targets.some((target) => target.companyOwned);

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  /**
   * ⌘/Ctrl+J toggles the menu — the shortcut the button advertises.
   *
   * `preventDefault` is not optional here: ⌘J is the browser's own Downloads
   * shortcut, so without it both fire. No typing guard, unlike ⌘L on the loads
   * boards — a modifier chord is not something you produce by typing, and the
   * palette's ⌘K takes the same view.
   *
   * The AI chat (Riley) has its own chord, ⌘I / Ctrl+I, so ⌘J is ours alone.
   */
  const hasTargets = targets.length > 0;

  useEffect(() => {
    // Nothing to open, nothing to preempt — a member with no create permission
    // keeps the browser's own ⌘J. (Guarded inside the effect, not around it:
    // the early return below must not skip a hook.)
    if (!hasTargets) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "j") return;
      // The plain chord only: Ctrl+Shift+J is the browser's DevTools console
      // and ⌥⌘J its own thing — neither should land here. Auto-repeat would
      // flip the popover for as long as the key is held.
      if (event.shiftKey || event.altKey || event.repeat) return;
      // Some modal already owns the screen — this widget's own create dialog,
      // or the ⌘K palette, which does not inert the page. Toggling the popover
      // behind it just leaves it open and unreachable underneath. The trigger's
      // own Popover is non-modal, so closing it with ⌘J still works.
      if (dialog || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      event.preventDefault();
      setOpen((prev) => {
        if (prev) setQuery("");
        return !prev;
      });
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hasTargets, dialog]);

  // Nothing this member may create — render no button at all.
  if (!hasTargets) return null;

  return (
    <>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex h-10 shrink-0 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface pr-1.5 pl-4 text-sm font-medium text-label hover:bg-surface-secondary"
          >
            {/* Icon and label ride together at 6px; the 12px gap is between
                that pair and the chip (Figma 3844:74888). */}
            <span className="flex items-center gap-1.5">
              <IconPlus className="size-4 shrink-0" aria-hidden />
              Create new
            </span>
            <ShortcutChip>⌘ J</ShortcutChip>
          </button>
        </PopoverTrigger>

        {/* 176px = the Figma panel: a 160px search field inside 8px padding. */}
        <PopoverContent
          align="end"
          className="w-44 overflow-hidden rounded-xl border-line bg-surface p-0 shadow-[0_4px_12px_0_rgba(174,174,174,0.25)]"
        >
          {/* Outside <Command>: its key handling must not see the picker's keys. */}
          {offerCompany ? (
            <div className="flex flex-col gap-1 border-b border-line p-2">
              <span className="px-1 text-xs font-medium text-label-tertiary">For company</span>
              <EntitySelect
                entityType="company"
                value={targetCompany}
                onChange={setTargetCompany}
                params={{ only: selectedCompanyUuids ?? undefined }}
                placeholder="Choose later"
                allowNone
                className="h-8 text-xs"
              />
            </div>
          ) : null}
          <Command
            // cmdk scores rows itself; the registry carries keywords so
            // "customer" finds Broker and "stop" finds Fuel stop.
            className="bg-transparent"
          >
            <div className="border-b border-line p-2">
              <div className="flex h-8 items-center rounded-[10px] border border-primary-disabled-light bg-surface-card px-2">
                <CommandPrimitive.Input
                  value={query}
                  onValueChange={setQuery}
                  placeholder="Search..."
                  className="h-full w-full bg-transparent text-xs font-medium text-label outline-none placeholder:text-label-secondary"
                />
              </div>
            </div>

            {/* cmdk sorts by moving the rows' DOM nodes and never moves them
                back: with the search cleared it simply stops sorting, so the
                list would keep the order of the last query. The key remounts
                the list when the field empties (or first fills), and React
                lays the rows out in registry order again. The input sits
                outside, so focus and the typed text are untouched. */}
            <CommandList
              key={query === "" ? "all" : "filtered"}
              ref={listRef}
              className="max-h-[168px] py-1"
            >
              <CommandEmpty className="px-3 py-4 text-left text-xs font-medium text-label-secondary">
                Nothing to create by that name.
              </CommandEmpty>
              {targets.map((target) => (
                <CommandItem
                  key={target.id}
                  value={`${target.label} ${target.keywords ?? ""}`}
                  onSelect={() => {
                    close();
                    if (target.kind === "route") {
                      router.push(createTargetHref(target, offerCompany ? targetCompany : null));
                      return;
                    }
                    setDialog(target.dialog);
                    setDialogCompany(target.companyOwned && offerCompany ? targetCompany : null);
                  }}
                  className="cursor-pointer rounded-[14px] px-3 py-1 text-sm font-medium text-label-secondary data-[selected=true]:bg-surface-secondary data-[selected=true]:text-label"
                >
                  {target.label}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Mounted outside the popover so closing the menu doesn't unmount the
          dialog it just opened. Each opener is a lazy chunk — the top bar is on
          every page, and these forms are not. */}
      <CreateDialogHost
        dialog={dialog}
        companyUuid={dialogCompany}
        onClose={() => setDialog(null)}
      />
    </>
  );
}
