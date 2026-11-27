import * as React from "react";
import type { ColumnSizingState, Table as TanstackTable, RowData } from "./table-features";

export function useDataGridColumnLayout<TData extends RowData>(
  table: TanstackTable<TData>,
  columnSizing: ColumnSizingState,
) {
  const visibleColumns = table.getVisibleLeafColumns();

  // Depend on sizes key -> live update while resizing (no refresh needed).
  const gridTemplateColumns = React.useMemo(() => {
    const sizesKey = visibleColumns
      .map((c) => (typeof columnSizing[c.id] === "number" ? columnSizing[c.id] : c.getSize()))
      .join("|");
    void sizesKey;
    return visibleColumns
      .map((c) => {
        const size = typeof columnSizing[c.id] === "number" ? columnSizing[c.id] : c.getSize();
        // `widthVar`: the track follows a CSS custom property the host can
        // move every frame without re-rendering the grid; `size` is its fallback.
        const widthVar = c.columnDef.meta?.widthVar;
        const w = widthVar ? `var(${widthVar}, ${size}px)` : `${size}px`;
        // `grow` columns absorb leftover width so narrow tables don't leave an
        // empty gap; a no-op once the columns already fill the container.
        return c.columnDef.meta?.grow === true ? `minmax(${w}, 1fr)` : w;
      })
      .join(" ");
  }, [visibleColumns, columnSizing]);

  return { visibleColumns, gridTemplateColumns };
}
