"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { useScopedRouter } from "@/shared/ui";
import { PERMISSIONS, useCan } from "@/shared/rbac";

const isCreateLoadHotkeyAllowedPath = (pathname: string | null): boolean => {
  if (!pathname) return false;
  // Tenant shell: only Live board + Loads board (product: REFACTOR_PLAN 2.12c).
  return pathname.endsWith("/live-board") || pathname.endsWith("/loads");
};

/** ⌘/Ctrl+L on the Live board or Loads board → the create-load page. */
export function CreateLoadHotkey() {
  const router = useScopedRouter();
  const pathname = usePathname();
  const canCreate = useCan(PERMISSIONS.LOAD_CREATE);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!canCreate || !isCreateLoadHotkeyAllowedPath(pathname)) return;
      // Ignore if typing in an input, textarea, or contenteditable element
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      if (isInput) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "l") {
        // Prevent browser's focus on URL bar
        e.preventDefault();
        router.push("/loads/create");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pathname, router, canCreate]);

  return null;
}
