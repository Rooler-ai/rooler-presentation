"use client";

import { Sheet, SheetContent, SheetTitle } from "@/shared/ui/components/sheet";
import { Drawer, DrawerContent } from "@/shared/ui/components/drawer";
import { DetailNavVisibilityProvider } from "@/shared/ui/detail";
import { cn } from "@/shared/lib/cn";

type ResponsiveDetailShellProps = {
  isMobile: boolean;
  open: boolean;
  onCloseAction: () => void;
  sheetAriaTitle: string;
  /** Десктоп: ширина и кнопка Navigation как в legacy dispatch-table */
  sheetNav?: {
    isOpen: boolean;
    onToggle: () => void;
  };
  /** Десктоп: переопределяет ширину/max-width SheetContent. Когда задан,
   * дефолтный `!max-w-none` (70vw/50vw) не применяется — консьюмер сам задаёт
   * ширину (напр. `sm:!max-w-lg` для стандартного узкого drawer). */
  sheetClassName?: string;
  /**
   * Hides the sheet's own collapse control — for a panel whose header carries
   * its own Close, so the band holds one affordance, not two.
   */
  sheetShowClose?: boolean;
  drawerBodyClassName?: string;
  sheetBodyClassName?: string;
  /** Десктоп: затемнить страницу под панелью (Figma-drawer'ы с overlay). По умолчанию — без оверлея. */
  sheetOverlay?: boolean;
  /**
   * `false` keeps a click on the overlay / outside the panel (and a swipe
   * down on mobile) from closing it — for a form with unsaved edits. The
   * panel's own Close / Cancel still call `onCloseAction`.
   */
  dismissOnOutsideClick?: boolean;
  children: React.ReactNode;
};

export const ResponsiveDetailShell = ({
  isMobile,
  open,
  onCloseAction,
  sheetAriaTitle,
  sheetNav,
  sheetClassName,
  sheetShowClose = true,
  drawerBodyClassName,
  sheetBodyClassName = "py-4",
  sheetOverlay = false,
  dismissOnOutsideClick = true,
  children,
}: ResponsiveDetailShellProps) => {
  const handleOpenChange = (next: boolean) => {
    if (!next) {
      onCloseAction();
    }
  };

  const navOpen = sheetNav?.isOpen ?? false;

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange} dismissible={dismissOnOutsideClick}>
        <DrawerContent>
          <div className={cn("max-h-[80vh] overflow-y-auto px-4 pb-4", drawerBodyClassName)}>
            {children}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  const hasNav = Boolean(sheetNav);

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        /* The shell renders its own sr-only title below; leaving the
           primitive's default in place would put two elements on the
           dialog's one title id and announce "Side panel" instead. */
        sheetAccessibleTitle={false}
        showOverlay={sheetOverlay}
        showCloseButton={sheetShowClose}
        showNavButton={hasNav}
        onNavButtonClick={sheetNav?.onToggle}
        isNavOpen={navOpen}
        onPointerDownOutside={(event) => {
          if (!dismissOnOutsideClick) event.preventDefault();
        }}
        className={cn(
          "overflow-y-auto transition-all duration-300",
          sheetClassName
            ? sheetClassName
            : cn("!max-w-none", hasNav && (navOpen ? "!w-[70vw]" : "!w-[50vw]")),
        )}
      >
        <SheetTitle className="sr-only">{sheetAriaTitle}</SheetTitle>
        <div className={sheetBodyClassName}>
          <DetailNavVisibilityProvider value={navOpen}>{children}</DetailNavVisibilityProvider>
        </div>
      </SheetContent>
    </Sheet>
  );
};
