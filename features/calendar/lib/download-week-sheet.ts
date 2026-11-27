import type { Borders, Cell, Fill } from "exceljs";

import { saveObjectUrl } from "@/shared/lib";

import type { HexColor, WeekSheetBorder, WeekSheetCell, WeekSheetModel } from "./week-sheet-model";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const FONT_NAME = "Arial";

const argb = (hex: HexColor) => `FF${hex.toUpperCase()}`;

const solidFill = (hex: HexColor): Fill => ({
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: argb(hex) },
});

const borders = (border: WeekSheetBorder): Partial<Borders> => {
  const side = (hex: HexColor | undefined) =>
    hex ? { style: "thin" as const, color: { argb: argb(hex) } } : undefined;
  return {
    ...(border.top && { top: side(border.top) }),
    ...(border.left && { left: side(border.left) }),
    ...(border.bottom && { bottom: side(border.bottom) }),
    ...(border.right && { right: side(border.right) }),
  };
};

/** Transcribe one model cell onto its worksheet cell — values, then the style. */
const applyCell = (target: Cell, cell: WeekSheetCell): void => {
  target.value = cell.value;
  if (cell.numFmt) target.numFmt = cell.numFmt;
  if (cell.fill) target.fill = solidFill(cell.fill);
  target.font = {
    name: FONT_NAME,
    size: cell.font?.size ?? 9,
    bold: cell.font?.bold ?? false,
    ...(cell.font?.color && { color: { argb: argb(cell.font.color) } }),
    ...(cell.font?.underline && { underline: true }),
  };
  if (cell.align) target.alignment = cell.align;
  if (cell.border) target.border = borders(cell.border);
  if (cell.note) target.note = cell.note;
};

/**
 * Write a `WeekSheetModel` as an .xlsx and hand it to the browser to save.
 * Thin IO over the pure, tested model: exceljs is imported lazily so it stays
 * out of the main chunk until the first export. Returns the filename saved.
 */
export async function downloadWeekSheet(model: WeekSheetModel): Promise<string> {
  const { Workbook } = await import("exceljs");
  const workbook = new Workbook();
  const sheet = workbook.addWorksheet(model.name, {
    views: [
      {
        state: "frozen",
        xSplit: model.frozen.columns,
        ySplit: model.frozen.rows,
        showGridLines: false,
      },
    ],
  });

  sheet.columns = model.columns.map(({ width }) => ({ width }));
  model.rows.forEach((row, index) => {
    sheet.getRow(index + 1).height = row.height;
    row.cells.forEach((cell) => applyCell(sheet.getCell(cell.row, cell.col), cell));
  });
  // After the styles: a merge copies the top-left cell's style onto the range.
  model.merges.forEach(({ top, left, bottom, right }) =>
    sheet.mergeCells(top, left, bottom, right),
  );

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([new Uint8Array(buffer)], { type: XLSX_MIME });
  const url = URL.createObjectURL(blob);
  try {
    saveObjectUrl(url, model.filename);
  } finally {
    URL.revokeObjectURL(url);
  }
  return model.filename;
}
