import * as React from "react";
import { DropdownMenuTrigger } from "@radix-ui/react-dropdown-menu";
import { motion, AnimatePresence } from "motion/react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Column, Table as TanstackTable, RowData } from "@/shared/ui/data-grid-table";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GripVertical,
  Settings2,
} from "lucide-react";

import { ButtonsGroupItem } from "@/shared/ui/buttons-group";
import { Button } from "@/shared/ui/components/button";
import { IconSettings03 } from "@/shared/ui/icons";
import {
  DEFAULT_TABLE_DENSITY,
  TABLE_DENSITY_LEVELS,
  getTableDensityLabel,
  type TableDensity,
} from "@/shared/lib/data-grid-density";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/shared/ui/components/dropdown-menu";
import { Label } from "@/shared/ui/components/label";
import { Switch } from "@/shared/ui/components/switch";
import { cn } from "@/shared/lib/cn";

import { renderTableColumnHeaderForMenu } from "@/shared/lib/table-column-header-menu";
import {
  DEFAULT_SHOW_HORIZONTAL_BORDERS,
  DEFAULT_SHOW_VERTICAL_BORDERS,
  useTableLayoutStore,
  type SpreadsheetAlign,
} from "@/shared/stores";
import { TableSort } from "./table-sort";
import {
  buildNextFullColumnOrderAfterMenuReorder,
  getHideableColumns,
  setAllColumnsVisible,
} from "./toolbar-column-order";

const toolbarDensityCardPreview: Record<
  TableDensity,
  { rows: number; gapClass: string; barClass: string }
> = {
  compact: { rows: 5, gapClass: "gap-[2px]", barClass: "h-[2px]" },
  default: { rows: 4, gapClass: "gap-1", barClass: "h-[2px]" },
  comfortable: { rows: 3, gapClass: "gap-1.5", barClass: "h-0.5" },
};

const DensityToolbarCard = ({
  level,
  selected,
  onSelect,
}: {
  level: TableDensity;
  selected: boolean;
  onSelect: () => void;
}) => {
  const preview = toolbarDensityCardPreview[level];
  const label = getTableDensityLabel(level);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={`${label} size`}
      onClick={onSelect}
      className={cn(
        "flex min-w-0 flex-1 flex-col items-stretch rounded-lg border p-1.5 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
        selected
          ? "border-primary bg-primary/5 shadow-sm"
          : "border-border bg-background hover:bg-muted/60",
      )}
    >
      <div
        className={cn(
          "mb-1.5 flex min-h-[34px] flex-col justify-center rounded-md bg-muted/50 px-1 py-1",
          preview.gapClass,
        )}
      >
        {Array.from({ length: preview.rows }, (_, i) => (
          <div
            key={i}
            className={cn("w-full shrink-0 rounded-full bg-foreground/30", preview.barClass)}
          />
        ))}
      </div>
      <span
        className={cn(
          "truncate text-[11px] font-medium leading-tight",
          selected ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
      </span>
    </button>
  );
};

type ToolbarViewColumnsSortableSectionProps<TData extends RowData> = {
  table: TanstackTable<TData>;
};

const SortableToolbarColumnRow = <TData extends RowData>({
  column,
  table,
  pinnedLeft,
}: {
  column: Column<TData, unknown>;
  table: TanstackTable<TData>;
  pinnedLeft: string[];
}) => {
  const disableReorder = Boolean(column.columnDef.meta?.disableColumnReorder);
  const isPinnedLeft = pinnedLeft.includes(column.id);
  const sortableDisabled = disableReorder || isPinnedLeft;
  const visible = column.getIsVisible();

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: column.id,
    disabled: sortableDisabled,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  const handleToggleVisibility = () => {
    column.toggleVisibility(!visible);
  };

  const handleVisibilityPointerStopPropagation = (e: React.PointerEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...(!sortableDisabled ? listeners : {})}
      aria-label={
        sortableDisabled
          ? `Column ${column.id} cannot be reordered`
          : `Drag to reorder column ${column.id}`
      }
      className={cn(
        "group flex min-h-8 items-center gap-0.5 rounded-sm py-0.5 pl-0.5 pr-1 text-sm outline-none hover:bg-accent/60",
        sortableDisabled ? "cursor-not-allowed" : "cursor-grab touch-none active:cursor-grabbing",
      )}
    >
      <span
        className="pointer-events-none flex size-7 shrink-0 items-center justify-center"
        aria-hidden
      >
        <GripVertical
          className={cn(
            "size-4 shrink-0 text-neutral-300 transition-colors group-hover:text-foreground",
            sortableDisabled && "text-muted-foreground/50 group-hover:text-muted-foreground/50",
          )}
        />
      </span>
      <div className="min-w-0 flex-1 pr-1">{renderTableColumnHeaderForMenu(table, column)}</div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 shrink-0 text-muted-foreground hover:text-foreground"
        onPointerDown={handleVisibilityPointerStopPropagation}
        onPointerDownCapture={handleVisibilityPointerStopPropagation}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleToggleVisibility();
        }}
        aria-label={visible ? `Hide column ${column.id}` : `Show column ${column.id}`}
        aria-pressed={visible}
      >
        {visible ? (
          <Eye className="size-4" aria-hidden />
        ) : (
          <EyeOff className="size-4 opacity-70" aria-hidden />
        )}
      </Button>
    </div>
  );
};

const ToolbarViewColumnsSortableSection = <TData extends RowData>({
  table,
}: ToolbarViewColumnsSortableSectionProps<TData>) => {
  const hideableColumns = getHideableColumns(table);
  const menuIdSet = new Set(hideableColumns.map((c) => c.id));
  const fullOrder = table.store.state.columnOrder;
  const inOrder = fullOrder.filter((id) => menuIdSet.has(id));
  const missing = hideableColumns.map((c) => c.id).filter((id) => !inOrder.includes(id));
  const menuOrderedIds = [...inOrder, ...missing];

  const pinnedLeft =
    table.options.meta != null &&
    typeof table.options.meta === "object" &&
    "pinnedLeft" in table.options.meta &&
    Array.isArray((table.options.meta as { pinnedLeft?: string[] }).pinnedLeft)
      ? (table.options.meta as { pinnedLeft: string[] }).pinnedLeft
      : [];

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const handleDragEnd = React.useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const fullOrder = table.store.state.columnOrder;
      const menuCols = getHideableColumns(table);
      const mSet = new Set(menuCols.map((c) => c.id));
      const menuOrdered = fullOrder.filter((id) => mSet.has(id));
      const tailMissing = menuCols.map((c) => c.id).filter((id) => !menuOrdered.includes(id));
      const orderedMenuIds = [...menuOrdered, ...tailMissing];
      const oldIndex = orderedMenuIds.indexOf(active.id as string);
      const newIndex = orderedMenuIds.indexOf(over.id as string);
      if (oldIndex === -1 || newIndex === -1) return;
      const newMenuOrder = arrayMove(orderedMenuIds, oldIndex, newIndex);
      const nextFull = buildNextFullColumnOrderAfterMenuReorder(fullOrder, mSet, newMenuOrder);
      table.setColumnOrder(nextFull);
    },
    [table],
  );

  if (menuOrderedIds.length === 0) return null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={menuOrderedIds} strategy={verticalListSortingStrategy}>
        {menuOrderedIds.map((id) => {
          const column = table.getColumn(id);
          if (!column) return null;
          return (
            <SortableToolbarColumnRow
              key={id}
              column={column}
              table={table}
              pinnedLeft={pinnedLeft}
            />
          );
        })}
      </SortableContext>
    </DndContext>
  );
};

export type DataTableToolbarVariant = "standalone" | "bar";

/** One consumer page of the Table Settings menu (see `settingsPages`). */
export interface TableSettingsPage {
  /** Unique within the menu; never `"main"` / `"columns"` (the built-in views). */
  id: string;
  /** Row text in the main view and the page's back-button title. */
  label: React.ReactNode;
  content: React.ReactNode;
}

export interface DataTableToolbarProps<TData extends RowData> {
  table: TanstackTable<TData>;
  tableId?: string;
  title?: string;
  density?: TableDensity;
  enableDensityControl?: boolean;
  /**
   * Opt into the "Spreadsheet" switch (renders the grid through `@jspreadsheet-ce/react`).
   * Off by default so only tables that wire up the spreadsheet view expose the toggle.
   */
  enableSpreadsheetToggle?: boolean;
  /**
   * Opt into the "Highlight updates" switch (realtime cell flash / row stripe —
   * see `data-grid-table/components/update-flash`). Unset store value = ON.
   */
  enableUpdateFlashToggle?: boolean;
  /**
   * The border state the grid actually renders (`DataGridTable` passes its
   * resolved flags, which honour a per-table `defaultShow*Borders`). Without
   * them the switches read the store and fall back to the global defaults —
   * the same resolution a grid without a table-level default makes.
   */
  showHorizontalBorders?: boolean;
  showVerticalBorders?: boolean;
  /** Primary action buttons (e.g. "Add New") */
  actions?: React.ReactNode;
  /** Toggle sorting popover */
  showSort?: boolean;
  /** Custom left content (filters, etc.) */
  renderLeft?: (table: TanstackTable<TData>) => React.ReactNode;
  /**
   * Custom right-cluster content (filters, actions, etc.). `tools.settingsMenu`
   * is the Table Settings menu when `settingsButton="custom"`, else null.
   */
  renderRight?: (
    table: TanstackTable<TData>,
    tools: { settingsMenu: React.ReactNode },
  ) => React.ReactNode;
  /**
   * `"custom"`: the toolbar draws no gear of its own and hands `renderRight`
   * the same Table Settings menu on a `ButtonsGroupItem` trigger, for a table
   * that folds it into its own segmented group (Figma 5820:100567,
   * [settings | export]). Like the rest of the right cluster, it yields to the
   * bulk-actions bar.
   */
  settingsButton?: "toolbar" | "custom";
  /** Bulk actions toolbar (visible when rows are selected) */
  renderBulkActions?: (
    selectedRows: TData[],
    table: TanstackTable<TData>,
    helpers: { clearSelection: () => void },
  ) => React.ReactNode;
  /**
   * Keep the toolbar in its normal layout even while rows are selected (skip the
   * bulk-actions swap). For screens whose selection CTA lives in a persistent
   * slot (e.g. a right-aligned button via {@link renderAfterViewOptions}), so the
   * left controls don't flicker in/out as the selection changes.
   */
  disableBulkActionsBar?: boolean;
  /** `bar` — компактная строка внутри command bar */
  variant?: DataTableToolbarVariant;
  /** Сторона кнопки сортировки: `start` (слева, по умолчанию) или `end` (справа, у шестерёнки). */
  sortAlign?: "start" | "end";
  /** Слот между `actions` и кнопкой View */
  renderToolbarEnd?: React.ReactNode;
  /**
   * Слот справа от кнопки Table Settings (шестерёнки) — для завершающего
   * правого CTA, который в макете стоит крайним (напр. зелёная «New …»).
   * Функция получает `table`, чтобы CTA мог зависеть от выделения/состояния.
   */
  renderAfterViewOptions?: React.ReactNode | ((table: TanstackTable<TData>) => React.ReactNode);
  /**
   * Дополнительные настройки, закреплённые сверху меню Table Settings
   * (например переключатель режима отображения). Получают тот же layout-слот,
   * что и встроенные тумблеры.
   */
  renderSettingsExtra?: React.ReactNode;
  /**
   * More mode switches, right under the built-in Spreadsheet / Highlight
   * updates ones (e.g. `<TableViewToggle inline />`). Shown with them — a
   * table offering neither shows none.
   */
  settingsModeToggles?: React.ReactNode;
  /**
   * The Spreadsheet switch's state and change, from outside instead of this
   * table's stored flag — for a board whose sheet excludes another mode (the
   * Live Board's sheet and its Merged Board turn each other off).
   */
  spreadsheetControl?: { enabled: boolean; onChange: (enabled: boolean) => void };
  /**
   * Consumer-owned pages of Table Settings, listed as "Label ›" rows under
   * "Columns visibility" and opened the same way (slide right, "‹ Label" to
   * come back). For settings too tall for a switch row — an ordered list, a
   * picker.
   */
  settingsPages?: readonly TableSettingsPage[];
  /**
   * Hide the grid-only settings (Table size / Borders) — e.g. when an alternate
   * view is active and those settings don't apply. Stored values are untouched.
   */
  hideTableViewSettings?: boolean;
  /**
   * Hide the Table Settings (gear) button entirely — e.g. when an alternate view
   * (Kanban) is active and column/grid settings don't apply.
   */
  hideViewOptions?: boolean;
  /** Remove the standalone toolbar's horizontal padding (flush to container). */
  flush?: boolean;
  /**
   * Убрать вертикальные отступы (`py-2`) у корня — для встроенных тулбаров в
   * detail-панелях, где нужна плотная посадка.
   */
  unclipped?: boolean;
}

export function DataTableToolbar<TData extends RowData>({
  table,
  tableId,
  title,
  density = DEFAULT_TABLE_DENSITY,
  enableDensityControl = false,
  enableSpreadsheetToggle = false,
  enableUpdateFlashToggle = false,
  showHorizontalBorders: showHorizontalBordersProp,
  showVerticalBorders: showVerticalBordersProp,
  actions,
  showSort = false,
  renderLeft,
  renderRight,
  settingsButton = "toolbar",
  renderBulkActions,
  disableBulkActionsBar = false,
  variant = "standalone",
  sortAlign = "start",
  renderToolbarEnd,
  renderAfterViewOptions,
  renderSettingsExtra,
  settingsModeToggles,
  spreadsheetControl,
  settingsPages,
  hideTableViewSettings = false,
  hideViewOptions = false,
  flush = false,
  unclipped = false,
}: DataTableToolbarProps<TData>) {
  const resolvedTableId =
    tableId ??
    (table.options.meta != null &&
    typeof table.options.meta === "object" &&
    "tableId" in table.options.meta
      ? (table.options.meta as { tableId?: string }).tableId
      : undefined);
  // Per-table selector: only re-render when THIS table's layout entry changes.
  const borderConfig = useTableLayoutStore((s) =>
    resolvedTableId ? s.tables[resolvedTableId] : undefined,
  );
  const setTableConfig = useTableLayoutStore((s) => s.setTableConfig);
  const showHorizontalBorders =
    showHorizontalBordersProp ??
    borderConfig?.showHorizontalBorders ??
    DEFAULT_SHOW_HORIZONTAL_BORDERS;
  const showVerticalBorders =
    showVerticalBordersProp ?? borderConfig?.showVerticalBorders ?? DEFAULT_SHOW_VERTICAL_BORDERS;
  const spreadsheetEnabled = spreadsheetControl?.enabled ?? borderConfig?.spreadsheet ?? false;
  const updateFlashEnabled = borderConfig?.updateFlash ?? true;

  const handleToggleHorizontalBorders = (next: boolean) => {
    if (!resolvedTableId) return;
    setTableConfig(resolvedTableId, { showHorizontalBorders: next });
  };

  const handleToggleVerticalBorders = (next: boolean) => {
    if (!resolvedTableId) return;
    setTableConfig(resolvedTableId, { showVerticalBorders: next });
  };

  const handleSetDensity = (next: TableDensity) => {
    if (!resolvedTableId || next === density) return;
    setTableConfig(resolvedTableId, { density: next });
  };

  const handleToggleSpreadsheet = (next: boolean) => {
    if (spreadsheetControl) {
      spreadsheetControl.onChange(next);
      return;
    }
    if (!resolvedTableId) return;
    setTableConfig(resolvedTableId, { spreadsheet: next });
  };

  const spreadsheetWordWrap = borderConfig?.spreadsheetWordWrap ?? false;
  const spreadsheetAlign: SpreadsheetAlign = borderConfig?.spreadsheetAlign ?? "left";

  const handleToggleSpreadsheetWordWrap = (next: boolean) => {
    if (!resolvedTableId) return;
    setTableConfig(resolvedTableId, { spreadsheetWordWrap: next });
  };

  const spreadsheetUppercase = borderConfig?.spreadsheetUppercase ?? false;

  const handleToggleSpreadsheetUppercase = (next: boolean) => {
    if (!resolvedTableId) return;
    setTableConfig(resolvedTableId, { spreadsheetUppercase: next });
  };

  const handleSetSpreadsheetAlign = (next: SpreadsheetAlign) => {
    if (!resolvedTableId || next === spreadsheetAlign) return;
    setTableConfig(resolvedTableId, { spreadsheetAlign: next });
  };

  const handleToggleUpdateFlash = (next: boolean) => {
    if (!resolvedTableId) return;
    setTableConfig(resolvedTableId, { updateFlash: next });
  };

  const selectedRows = table.getFilteredSelectedRowModel().rows;
  const hasSelection = selectedRows.length > 0;
  // Whether the left cluster swaps to the bulk-actions bar. Suppressed when the
  // caller keeps its own persistent selection CTA, so the left controls hold still.
  const showBulkBar = hasSelection && !disableBulkActionsBar;
  const isBar = variant === "bar";

  const handleClearSelection = () => {
    table.resetRowSelection();
  };

  // "main" | "columns" | a consumer page id (see `settingsPages`).
  const [view, setView] = React.useState<string>("main");
  const activePage =
    view !== "main" && view !== "columns"
      ? (settingsPages?.find((page) => page.id === view) ?? null)
      : null;

  const slideTransition = { type: "tween" as const, duration: 0.18, ease: "easeOut" as const };

  const viewMenu = (
    <DropdownMenu
      onOpenChange={(open) => {
        // Always reopen on the main view
        if (!open) setView("main");
      }}
    >
      <DropdownMenuTrigger asChild>
        {settingsButton === "custom" ? (
          <ButtonsGroupItem aria-label="Table settings" title="Table settings">
            <IconSettings03 aria-hidden />
          </ButtonsGroupItem>
        ) : (
          <Button
            variant="outline"
            size={isBar ? "icon" : "sm"}
            className={cn("shrink-0 p-0", isBar ? "shadow-none" : "h-8 w-8")}
          >
            <Settings2 className="h-4" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="z-[100] min-w-[272px] max-w-[min(320px,calc(100vw-1rem))] overflow-hidden p-0"
      >
        <div className="relative overflow-hidden">
          <AnimatePresence initial={false} mode="popLayout">
            {view === "main" ? (
              <motion.div
                key="main"
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={slideTransition}
                className="p-1.5"
              >
                {/* Consumer-provided view toggles (e.g. Calendar), pinned above
                    the built-in settings. */}
                {renderSettingsExtra ? (
                  <>
                    {renderSettingsExtra}
                    {/* Divider only when settings follow below. */}
                    {!hideTableViewSettings ||
                    (resolvedTableId && (enableSpreadsheetToggle || enableUpdateFlashToggle)) ? (
                      <DropdownMenuSeparator className="mx-8 my-3" />
                    ) : null}
                  </>
                ) : null}

                {/* Mode toggles — pinned to the top. Spreadsheet: when ON, the
                    table-only settings (Table size / Borders) are hidden but
                    keep their stored values, so switching back OFF restores
                    them as-is. Highlight updates: realtime cell flash + row
                    stripe, applies to both bodies. */}
                {resolvedTableId && (enableSpreadsheetToggle || enableUpdateFlashToggle) ? (
                  <>
                    <div className="flex flex-col gap-0.5 px-1 py-0.5">
                      {enableSpreadsheetToggle ? (
                        <div className="flex min-h-8 items-center justify-between gap-3 rounded-sm px-2 py-1 hover:bg-accent/60">
                          <Label
                            htmlFor={`${resolvedTableId}-spreadsheet`}
                            className="cursor-pointer text-sm font-normal leading-none text-foreground"
                          >
                            Spreadsheet
                          </Label>
                          <Switch
                            id={`${resolvedTableId}-spreadsheet`}
                            checked={spreadsheetEnabled}
                            onCheckedChange={handleToggleSpreadsheet}
                            className="origin-right scale-[0.80]"
                          />
                        </div>
                      ) : null}
                      {enableUpdateFlashToggle ? (
                        <div className="flex min-h-8 items-center justify-between gap-3 rounded-sm px-2 py-1 hover:bg-accent/60">
                          <Label
                            htmlFor={`${resolvedTableId}-update-flash`}
                            className="cursor-pointer text-sm font-normal leading-none text-foreground"
                          >
                            Highlight updates
                          </Label>
                          <Switch
                            id={`${resolvedTableId}-update-flash`}
                            checked={updateFlashEnabled}
                            onCheckedChange={handleToggleUpdateFlash}
                            className="origin-right scale-[0.80]"
                          />
                        </div>
                      ) : null}
                      {/* The table's own mode switches (e.g. Live Board's Merged Board). */}
                      {settingsModeToggles}
                      {/* Sheet-wide text settings (Google Sheets-like) — only
                          meaningful while the sheet body is on; the native
                          grid keeps its own cell renderers. */}
                      {enableSpreadsheetToggle && spreadsheetEnabled ? (
                        <>
                          <div className="flex min-h-8 items-center justify-between gap-3 rounded-sm px-2 py-1 hover:bg-accent/60">
                            <Label
                              htmlFor={`${resolvedTableId}-spreadsheet-wrap`}
                              className="cursor-pointer text-sm font-normal leading-none text-foreground"
                            >
                              Wrap text
                            </Label>
                            <Switch
                              id={`${resolvedTableId}-spreadsheet-wrap`}
                              checked={spreadsheetWordWrap}
                              onCheckedChange={handleToggleSpreadsheetWordWrap}
                              className="origin-right scale-[0.80]"
                            />
                          </div>
                          <div className="flex min-h-8 items-center justify-between gap-3 rounded-sm px-2 py-1 hover:bg-accent/60">
                            <Label
                              htmlFor={`${resolvedTableId}-spreadsheet-uppercase`}
                              className="cursor-pointer text-sm font-normal leading-none text-foreground"
                            >
                              UPPERCASE
                            </Label>
                            <Switch
                              id={`${resolvedTableId}-spreadsheet-uppercase`}
                              checked={spreadsheetUppercase}
                              onCheckedChange={handleToggleSpreadsheetUppercase}
                              className="origin-right scale-[0.80]"
                            />
                          </div>
                          <div className="flex min-h-8 items-center justify-between gap-3 rounded-sm px-2 py-1">
                            <span className="text-sm font-normal leading-none text-foreground">
                              Text alignment
                            </span>
                            <div
                              className="flex gap-0.5"
                              role="radiogroup"
                              aria-label="Text alignment"
                            >
                              {(
                                [
                                  ["left", AlignLeft, "Align left"],
                                  ["center", AlignCenter, "Align center"],
                                  ["right", AlignRight, "Align right"],
                                ] as const
                              ).map(([value, Icon, label]) => (
                                <Button
                                  key={value}
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  role="radio"
                                  aria-checked={spreadsheetAlign === value}
                                  aria-label={label}
                                  title={label}
                                  className={cn(
                                    "size-7",
                                    spreadsheetAlign === value &&
                                      "bg-accent text-accent-foreground",
                                  )}
                                  onClick={() => handleSetSpreadsheetAlign(value)}
                                >
                                  <Icon className="size-4" />
                                </Button>
                              ))}
                            </div>
                          </div>
                        </>
                      ) : null}
                    </div>
                    <DropdownMenuSeparator className="mx-8 my-3" />
                  </>
                ) : null}

                {/* Table size — native grid only, hidden in spreadsheet mode
                    and when grid-only settings are suppressed. */}
                {resolvedTableId &&
                enableDensityControl &&
                !spreadsheetEnabled &&
                !hideTableViewSettings ? (
                  <>
                    <DropdownMenuLabel className="px-2">Table size</DropdownMenuLabel>
                    <div
                      className="flex gap-1.5 px-1 pb-1 pt-0.5"
                      role="radiogroup"
                      aria-label="Table size"
                    >
                      {TABLE_DENSITY_LEVELS.map((level) => (
                        <DensityToolbarCard
                          key={level}
                          level={level}
                          selected={density === level}
                          onSelect={() => {
                            handleSetDensity(level);
                          }}
                        />
                      ))}
                    </div>
                    <DropdownMenuSeparator className="mx-8 my-3" />
                  </>
                ) : null}

                {/* Borders — native grid only, hidden in spreadsheet mode
                    and when grid-only settings are suppressed. */}
                {resolvedTableId && !spreadsheetEnabled && !hideTableViewSettings ? (
                  <>
                    <DropdownMenuLabel className="px-2">Borders</DropdownMenuLabel>
                    <div className="flex flex-col gap-0.5 px-1 py-0.5">
                      <div className="flex min-h-8 items-center justify-between gap-3 rounded-sm px-2 py-1 hover:bg-accent/60">
                        <Label
                          htmlFor={`${resolvedTableId}-borders-horizontal`}
                          className="cursor-pointer text-sm font-normal leading-none text-foreground"
                        >
                          Horizontal
                        </Label>
                        <Switch
                          id={`${resolvedTableId}-borders-horizontal`}
                          checked={showHorizontalBorders}
                          onCheckedChange={handleToggleHorizontalBorders}
                          className="origin-right scale-[0.80]"
                        />
                      </div>
                      <div className="flex min-h-8 items-center justify-between gap-3 rounded-sm px-2 py-1 hover:bg-accent/60">
                        <Label
                          htmlFor={`${resolvedTableId}-borders-vertical`}
                          className="cursor-pointer text-sm font-normal leading-none text-foreground"
                        >
                          Vertical
                        </Label>
                        <Switch
                          id={`${resolvedTableId}-borders-vertical`}
                          checked={showVerticalBorders}
                          onCheckedChange={handleToggleVerticalBorders}
                          className="origin-right scale-[0.80]"
                        />
                      </div>
                    </div>
                    <DropdownMenuSeparator className="mx-8 my-3" />
                  </>
                ) : null}

                {/* Columns -> opens the columns sub-view (slides right).
                    Grid-only, hidden when grid settings are suppressed. */}
                {!hideTableViewSettings || (settingsPages && settingsPages.length > 0) ? (
                  <div className="flex flex-col gap-0.5 px-1 py-0.5">
                    {!hideTableViewSettings ? (
                      <button
                        type="button"
                        onClick={() => setView("columns")}
                        className="flex min-h-8 items-center justify-between gap-3 rounded-sm px-2 py-1 hover:bg-accent/60"
                      >
                        <span className="text-sm font-normal leading-none text-foreground">
                          Columns visibility
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </button>
                    ) : null}
                    {/* Consumer pages (e.g. Live Board's "Status order") — the
                        same row + slide as Columns. */}
                    {settingsPages?.map((page) => (
                      <button
                        key={page.id}
                        type="button"
                        onClick={() => setView(page.id)}
                        className="flex min-h-8 items-center justify-between gap-3 rounded-sm px-2 py-1 hover:bg-accent/60"
                      >
                        <span className="text-sm font-normal leading-none text-foreground">
                          {page.label}
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </button>
                    ))}
                  </div>
                ) : null}
              </motion.div>
            ) : activePage ? (
              <motion.div
                key={activePage.id}
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={slideTransition}
                className="flex max-h-[70vh] flex-col overflow-y-auto p-1.5"
              >
                <div className="my-1 flex items-stretch justify-between gap-2 px-1.5">
                  <button
                    type="button"
                    onClick={() => setView("main")}
                    className="flex min-h-8 items-center gap-1.5 rounded-sm py-1 px-2 text-left hover:bg-accent/60"
                  >
                    <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="text-sm font-medium leading-none text-foreground">
                      {activePage.label}
                    </span>
                  </button>
                </div>
                {activePage.content}
              </motion.div>
            ) : (
              <motion.div
                key="columns"
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={slideTransition}
                className="flex max-h-[70vh] flex-col overflow-y-auto p-1.5"
              >
                {/* Back to the main settings view + bulk show/hide */}
                <div className="my-1 flex items-stretch justify-between gap-2 px-1.5">
                  <button
                    type="button"
                    onClick={() => setView("main")}
                    className="flex min-h-8 items-center gap-1.5 rounded-sm py-1 px-2 text-left hover:bg-accent/60"
                  >
                    <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="text-sm font-medium leading-none text-foreground">
                      Table settings
                    </span>
                  </button>
                  <div className="flex justify-end px-3 items-center gap-2 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => setAllColumnsVisible(table, true)}
                      className="text-primary hover:underline"
                    >
                      Show all
                    </button>
                    <span className="text-muted-foreground/40">·</span>
                    <button
                      type="button"
                      onClick={() => setAllColumnsVisible(table, false)}
                      className="text-primary hover:underline"
                    >
                      Hide all
                    </button>
                  </div>
                </div>

                <ToolbarViewColumnsSortableSection table={table} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div
      aria-label={title}
      className={cn(
        "relative flex flex-col",
        isBar ? "gap-0 py-0" : unclipped ? "gap-2" : "gap-2 py-2",
      )}
    >
      <div
        className={cn(
          "flex min-h-8 items-center justify-between",
          // `bar` is the design-refresh toolbar (Figma node 114:9735): a 60px row —
          // 36px controls inset by 12px — instead of the legacy flush 32px strip.
          // `flush` drops the horizontal inset for tables whose container
          // already carries the page padding (Figma 875:29266).
          isBar
            ? cn("min-h-[60px] gap-2 py-3", flush ? "px-0" : "px-3")
            : cn("min-h-[40px] gap-4", flush ? "px-0" : "px-2"),
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {showBulkBar ? (
            <motion.div
              key="selection-mode"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto no-scrollbar"
            >
              {renderBulkActions?.(
                selectedRows.map((r) => r.original),
                table,
                { clearSelection: handleClearSelection },
              )}
            </motion.div>
          ) : (
            <motion.div
              key="normal-mode"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex min-w-0 flex-1 items-center gap-3"
            >
              {actions}

              {renderLeft ? (
                renderLeft(table)
              ) : showSort && sortAlign === "start" ? (
                <TableSort table={table} columns={table.getAllColumns()} />
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex shrink-0 items-center gap-2">
          {/* The right cluster yields to the bulk bar; with that bar suppressed the
              toolbar keeps its normal layout, so it stays while rows are checked. */}
          {!showBulkBar && renderRight
            ? renderRight(table, {
                settingsMenu: settingsButton === "custom" && !hideViewOptions ? viewMenu : null,
              })
            : null}
          {showSort && sortAlign === "end" ? (
            <TableSort table={table} columns={table.getAllColumns()} />
          ) : null}
          {renderToolbarEnd}
          {hideViewOptions || settingsButton === "custom" ? null : viewMenu}
          {typeof renderAfterViewOptions === "function"
            ? renderAfterViewOptions(table)
            : renderAfterViewOptions}
        </div>
      </div>
    </div>
  );
}
