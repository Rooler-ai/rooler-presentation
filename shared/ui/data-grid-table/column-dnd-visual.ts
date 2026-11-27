import type * as React from "react";

/** Безопасное имя для CSS custom properties (совпадает с префиксом в header-cell). */
export const sanitizeDataGridColumnIdForCss = (columnId: string) =>
  columnId.replace(/[^a-zA-Z0-9_-]/g, "_");

/** Стили ячейки тела: читают transform/opacity/transition с корня грида (пишет header-cell). */
export const getDataGridColumnCellDnDStyle = (columnId: string): React.CSSProperties => {
  const s = sanitizeDataGridColumnIdForCss(columnId);
  const p = `--dg-col-dnd-${s}`;
  return {
    transform: `translate3d(var(${p}-x, 0px), var(${p}-y, 0px), 0)`,
    opacity: `var(${p}-opacity, 1)` as React.CSSProperties["opacity"],
    /** Без fallback: если переменная не задана, правило невалидно и не перетирает transition ячейки. */
    transition: `var(${p}-transition)` as React.CSSProperties["transition"],
  };
};
