import { type TableDensity } from "@/shared/lib/data-grid-density";

export const dataGridCellBase =
  "group/cell flex min-w-0 items-center whitespace-nowrap align-middle px-2";

export const dataGridStickyCellBase =
  "bg-surface group-data-[state=selected]:bg-surface-secondary group-hover:bg-surface-secondary";

export const dataGridHeaderBase = "bg-surface-secondary";

export const dataGridHeaderCellBase =
  "text-label-tertiary h-9 !px-2 text-left align-middle font-semibold";

/** `border-b` всегда 1px — цвет переключают в body, чтобы не было скачка layout при toggle. */
export const dataGridRowBase =
  "group border-b border-transparent text-label hover:bg-surface-secondary data-[state=selected]:bg-surface-secondary";

export const dataGridHeaderRowShadow = "shadow-[0_1px_0_0_var(--line)]";

/**
 * Form controls inside body cells often ship fixed `h-9` / `px-3` / `text-sm` (shadcn Input,
 * SelectTrigger). These descendants override them so inputs track row density like plain text.
 */
const bodyControlInputs = "[&_input:not([type=checkbox]):not([type=radio]):not([type=file])]";
const bodyControlTextarea = "[&_textarea]";
const bodyControlSelectTrigger = "[&_[data-slot=select-trigger]]";

type DataGridDensityStyles = {
  bodyCell: string;
  bodyText: string;
  /** Overrides for inputs, textareas, and select triggers inside body cells (see bodyControl*). */
  bodyControls: string;
  headerCell: string;
  headerTitle: string;
  headerSelectCell: string;
  headerSelectControl: string;
  bodySelectCell: string;
  bodySelectControl: string;
  dragHandle: string;
  skeletonBodyBar: string;
};

export const dataGridDensityStyles: Record<TableDensity, DataGridDensityStyles> = {
  compact: {
    bodyCell: "py-0",
    /** Ячейки колонок часто рендерят `text-sm` на внутренних span — поджимаем их в compact. */
    bodyText: "!text-[10px] [&_.text-sm]:text-xs",
    bodyControls: [
      `${bodyControlInputs}:!h-6 ${bodyControlInputs}:!min-h-0 ${bodyControlInputs}:!px-1.5 ${bodyControlInputs}:!py-0 ${bodyControlInputs}:!text-[10px]`,
      `${bodyControlTextarea}:!min-h-6 ${bodyControlTextarea}:!px-1.5 ${bodyControlTextarea}:!py-0.5 ${bodyControlTextarea}:!text-[10px]`,
      `${bodyControlSelectTrigger}:!h-6 ${bodyControlSelectTrigger}:!min-h-6 ${bodyControlSelectTrigger}:!px-2 ${bodyControlSelectTrigger}:!py-0 ${bodyControlSelectTrigger}:!text-[10px]`,
    ].join(" "),
    headerCell: "py-1.5 px-2",
    headerTitle: "text-xs",
    headerSelectCell: "min-h-[18px]",
    headerSelectControl: "h-full w-full",
    bodySelectCell: "min-h-[18px]",
    bodySelectControl: "h-full w-full",
    dragHandle: "size-4",
    skeletonBodyBar: "h-3.5",
  },
  default: {
    /* min-h matches the design-refresh 44px row (Figma tables); the select
       cell already carried it — this aligns rows without a selection column. */
    bodyCell: "min-h-[44px] py-2",
    bodyText: "text-sm",
    bodyControls: [
      `${bodyControlInputs}:!h-9 ${bodyControlInputs}:!min-h-9 ${bodyControlInputs}:!px-3 ${bodyControlInputs}:!py-1 ${bodyControlInputs}:!text-sm`,
      `${bodyControlTextarea}:!min-h-9 ${bodyControlTextarea}:!px-3 ${bodyControlTextarea}:!py-1 ${bodyControlTextarea}:!text-sm`,
      `${bodyControlSelectTrigger}:!h-9 ${bodyControlSelectTrigger}:!min-h-9 ${bodyControlSelectTrigger}:!px-3 ${bodyControlSelectTrigger}:!py-2 ${bodyControlSelectTrigger}:!text-sm`,
    ].join(" "),
    headerCell: "py-2 px-2",
    headerTitle: "text-sm",
    headerSelectCell: "min-h-[44px]",
    headerSelectControl: "h-full w-full",
    bodySelectCell: "min-h-[44px]",
    bodySelectControl: "h-full w-full",
    dragHandle: "size-7",
    skeletonBodyBar: "h-5",
  },
  comfortable: {
    bodyCell: "py-3",
    bodyText: "text-sm",
    bodyControls: [
      `${bodyControlInputs}:!h-10 ${bodyControlInputs}:!min-h-10 ${bodyControlInputs}:!px-3 ${bodyControlInputs}:!py-1.5 ${bodyControlInputs}:!text-sm`,
      `${bodyControlTextarea}:!min-h-10 ${bodyControlTextarea}:!px-3 ${bodyControlTextarea}:!py-1.5 ${bodyControlTextarea}:!text-sm`,
      `${bodyControlSelectTrigger}:!h-10 ${bodyControlSelectTrigger}:!min-h-10 ${bodyControlSelectTrigger}:!px-3 ${bodyControlSelectTrigger}:!py-2 ${bodyControlSelectTrigger}:!text-sm`,
    ].join(" "),
    headerCell: "py-2.5 px-2",
    headerTitle: "text-sm",
    headerSelectCell: "min-h-[50px]",
    headerSelectControl: "h-full w-full",
    bodySelectCell: "min-h-[50px]",
    bodySelectControl: "h-full w-full",
    dragHandle: "size-8",
    skeletonBodyBar: "h-5",
  },
};
