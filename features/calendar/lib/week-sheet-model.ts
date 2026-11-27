/**
 * The Alternative Calendar as a spreadsheet: a plain-data model of the .xlsx
 * that "Export to Excel" writes, built from exactly what `SpreadsheetWeekView`
 * renders and nothing else. Pure — no exceljs, no React — so the mapping is
 * unit-tested here and `download-week-sheet.ts` only transcribes it.
 *
 * ## Rows
 *
 * - Row 1 is the header: the day block on the sheet's green, the totals block
 *   on its blue, today's day label underlined.
 * - Each dispatcher is ONE band row: the driver count, the dispatcher's name
 *   merged across the identity and label columns, the day columns on the same
 *   band fill, and the group's totals.
 * - Only the header row is frozen. Frozen columns would keep the identity
 *   columns in view, but Google Sheets paints the freeze boundary as a grey bar
 *   down the whole sheet (the empty rows too), which read as a stray stripe.
 * - Each driver is THREE sheet rows — the on-screen row's Rate / Load # / Miles
 *   sub-rows. The index, name, truck, trailer, every non-load day cell (ENROUTE,
 *   a status block, an empty day) and the five totals are merged vertically
 *   across the three; the label column and a load's day cell are the three
 *   figures the sub-rows exist for and stay three cells.
 *
 * ## Palette
 *
 * The on-screen colours are CSS variables in `spreadsheet-week-view.css`
 * (light palette). `WEEK_SHEET_PALETTE` is their one copy here, keyed by the
 * same `gb-*` class names `statusColorClasses` hands out, so a fill is looked
 * up by class and the two cannot name different colours for one state. Tints
 * the CSS mixes at render time (`color-mix(… N%, white)`) are flattened by
 * `blendOverWhite`, never hand-typed. Change a colour in the CSS → change it
 * here in the same commit.
 *
 * Numbers stay numbers so Google Sheets can sum them; the number formats carry
 * the "$" and the sign. Strings are only load numbers, labels, names and "—".
 */
import { format, isSameDay } from "date-fns";

import { getDriverContractIndicatorText } from "@/shared/lib";

import type { CalendarEvent, Driver } from "../model/types";
import type { WeekTargets } from "../model/week-targets";
import {
  COL,
  planRowDetails,
  resolveCell,
  statusColorClasses,
} from "../ui/event-calendar/spreadsheet-week-view.shared";
import { getInitials } from "@/shared/lib/format";

import { stripRateSuffix } from "./utils";
import {
  computeDispatcherTotals,
  driverMetrics,
  driverRowKey,
  groupDriversByDispatcher,
  groupEventsByDriver,
} from "./week-view-math";

// ── Model ───────────────────────────────────────────────────────────────────

/** A 6-digit lowercase RGB hex without "#", e.g. "2f5597". */
export type HexColor = string;

export interface WeekSheetFont {
  bold?: boolean;
  /** Point size. */
  size?: number;
  color?: HexColor;
  underline?: boolean;
}

export interface WeekSheetBorder {
  top?: HexColor;
  left?: HexColor;
  bottom?: HexColor;
  right?: HexColor;
}

export interface WeekSheetCell {
  /** 1-based sheet coordinates. */
  row: number;
  col: number;
  value: string | number | null;
  /** Excel number format, e.g. `"$"#,##0`. Only with a numeric `value`. */
  numFmt?: string;
  /** Solid background; none → the sheet's white. */
  fill?: HexColor;
  font?: WeekSheetFont;
  align?: { horizontal?: "left" | "center" | "right"; vertical?: "top" | "middle" | "bottom" };
  /** Thin line per side, in that colour; a missing side draws none. */
  border?: WeekSheetBorder;
  /** A cell note (Google Sheets keeps it) — the assignment snapshot / the company. */
  note?: string;
}

export interface WeekSheetRow {
  /** Row height in points. */
  height: number;
  cells: WeekSheetCell[];
}

/** An inclusive 1-based range to merge; the top-left cell carries the style. */
export interface WeekSheetMerge {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

export interface WeekSheetModel {
  /** Worksheet name, e.g. "Week of 24 Aug 2026". */
  name: string;
  /** The file this sheet saves as, from `weekSheetFilename`. */
  filename: string;
  columns: { width: number }[];
  frozen: { columns: number; rows: number };
  rows: WeekSheetRow[];
  merges: WeekSheetMerge[];
}

export interface WeekSheetInput {
  /** The week's days, Monday first — `getWeekDays(currentDate)`. */
  days: Date[];
  drivers: Driver[];
  /** The events the view receives (already colour-filtered by the page). */
  events: CalendarEvent[];
  /** `useWeekTargets()` — null when no company's targets apply ("—" cells). */
  targets: WeekTargets | null;
  /** `useShowCompanyColumn()` — the company goes into a note only when true. */
  showCompany: boolean;
  /** Which day label to underline; omitted → none. */
  today?: Date;
}

// ── Palette ─────────────────────────────────────────────────────────────────

/** Mix `hex` at `alpha` over white — the CSS `color-mix(… N%, white)` flattened. */
export function blendOverWhite(hex: HexColor, alpha: number): HexColor {
  const clean = hex.replace(/^#/, "");
  const channel = (offset: number) => {
    const value = Number.parseInt(clean.slice(offset, offset + 2), 16);
    return Math.round(value * alpha + 255 * (1 - alpha))
      .toString(16)
      .padStart(2, "0");
  };
  return `${channel(0)}${channel(2)}${channel(4)}`;
}

/**
 * The light palette of `spreadsheet-week-view.css` (`[data-slot=
 * "spreadsheet-week-view"]`). Same names as the CSS variables, minus `--gb-`;
 * the neutral surfaces come from the app tokens in `globals.css`.
 */
export const WEEK_SHEET_PALETTE = {
  headGreen: "38601f",
  headBlue: "2f5597",
  headFg: "ffffff",
  surface: "ffffff",
  /** `--label` in globals.css. */
  fg: "2d2c2c",
  /** `--label-secondary` in globals.css. */
  mutedFg: "5e6270",
  /** `--label-tertiary` in globals.css — the "—" of a cell without targets. */
  faintFg: "7f9ea0",
  /** The dark text the light fills (NEW DRIVER, drafts) carry instead of white. */
  darkFg: "1f2937",
  enroute: "2a56c6",
  home: "cc7b7b",
  shop: "e69138",
  alert: "e02b20",
  new: "93c47d",
  draft: "ffd966",
  rest: "76a5af",
  other: "8e7cc3",
  negative: "c0392b",
  positive: "1e7a3c",
} as const;

/**
 * Fill + text per `gb-status-*` class — the one place the sheet's status
 * colours are named, keyed by the class `statusColorClasses` returns.
 */
export const STATUS_FILLS: Record<string, { fill: HexColor; text: HexColor }> = {
  "gb-status-draft": { fill: WEEK_SHEET_PALETTE.draft, text: WEEK_SHEET_PALETTE.darkFg },
  "gb-status-home": { fill: WEEK_SHEET_PALETTE.home, text: WEEK_SHEET_PALETTE.headFg },
  "gb-status-shop": { fill: WEEK_SHEET_PALETTE.shop, text: WEEK_SHEET_PALETTE.headFg },
  "gb-status-alert": { fill: WEEK_SHEET_PALETTE.alert, text: WEEK_SHEET_PALETTE.headFg },
  "gb-status-new": { fill: WEEK_SHEET_PALETTE.new, text: WEEK_SHEET_PALETTE.darkFg },
  "gb-status-rest": { fill: WEEK_SHEET_PALETTE.rest, text: WEEK_SHEET_PALETTE.headFg },
  "gb-status-other": { fill: WEEK_SHEET_PALETTE.other, text: WEEK_SHEET_PALETTE.headFg },
  "gb-status-enroute": { fill: WEEK_SHEET_PALETTE.enroute, text: WEEK_SHEET_PALETTE.headFg },
};

/** The `gb-status-*` fill of an event, by the class the view paints it with. */
export const statusFillOf = (event: CalendarEvent): { fill: HexColor; text: HexColor } => {
  const className = statusColorClasses(event)
    .split(/\s+/)
    .find((token) => token.startsWith("gb-status-"));
  return (className ? STATUS_FILLS[className] : undefined) ?? STATUS_FILLS["gb-status-enroute"]!;
};

/** `--gb-line`: the grid, `--label` at 28% over white. */
export const GRID_LINE = blendOverWhite(WEEK_SHEET_PALETTE.fg, 0.28);
/** `--gb-line-inner`: the rule between a cell's three sub-rows, `--label` at 7%. */
export const INNER_LINE = blendOverWhite(WEEK_SHEET_PALETTE.fg, 0.07);
/** `--gb-group-bg`: the dispatcher band, the totals blue at 12% over white. */
export const BAND_FILL = blendOverWhite(WEEK_SHEET_PALETTE.headBlue, 0.12);
/** `--gb-positive-fill` / `--gb-negative-fill`: the balance block at 20%. */
export const POSITIVE_FILL = blendOverWhite(WEEK_SHEET_PALETTE.positive, 0.2);
export const NEGATIVE_FILL = blendOverWhite(WEEK_SHEET_PALETTE.negative, 0.2);

// ── Formats & sizes ─────────────────────────────────────────────────────────

export const MONEY_FMT = '"$"#,##0';
export const SIGNED_MONEY_FMT = '+"$"#,##0;-"$"#,##0';
export const MILES_FMT = "#,##0";
/**
 * Miles with a fraction keep it, as `toLocaleString()` does on screen ("478.05");
 * a whole number stays "2,884" — one format for both would print "2,884." or "478".
 */
export const milesFmt = (miles: number): string =>
  Number.isInteger(miles) ? MILES_FMT : "#,##0.###";
export const PER_MILE_FMT = '"$"0.00';

/** The "—" of a Reach / Balance cell without a target. */
export const NO_TARGET = "—";
export const ENROUTE_LABEL = "ENROUTE";

/** Row heights in points: 44px header, 32px band, 22px sub-row (×0.75). */
const HEADER_H = 33;
const BAND_H = 24;
const SUB_ROW_H = 16.5;

/**
 * Excel column width (characters) for a pixel width — the usual 7px/char.
 * Never exactly 9: ExcelJS treats 9 as the default width and writes no `<col>`
 * for it (`Column.isCustomWidth`), so the sheet would fall back to its own.
 */
const colWidth = (px: number) => {
  const width = Math.round(((px - 5) / 7) * 100) / 100;
  return width === 9 ? 9.01 : width;
};

/** 1-based column indices of the fixed columns; the days sit between. */
const COL_IDX = 1;
const COL_NAME = 2;
const COL_TRUCK = 3;
const COL_TRAILER = 4;
const COL_LABEL = 5;
const DAY_START = 6;
const FROZEN_COLUMNS = 0;

const BODY_FONT_SIZE = 9;
const FIGURE_FONT_SIZE = 10;
const LABEL_FONT_SIZE = 8;

// ── Names ───────────────────────────────────────────────────────────────────

/** `calendar-week-<yyyy-MM-dd>.xlsx`, from the week's Monday. */
export const weekSheetFilename = (monday: Date): string =>
  `calendar-week-${format(monday, "yyyy-MM-dd")}.xlsx`;

/** The worksheet's name — "Week of 24 Aug 2026". */
export const weekSheetName = (monday: Date): string => `Week of ${format(monday, "d MMM yyyy")}`;

/** The tooltip of the amber triangle `DriverContractIndicator` draws instead of a glyph. */
export const NO_ACTIVE_CONTRACT = "No active contract";

/**
 * The row's name as the sheet writes it: the contract glyph in square brackets
 * ("[C%] ANN LEE" — on screen it is a pill, in a cell the brackets keep it apart
 * from the name), then the name in capitals. A driver without an active
 * contract gets no glyph — the screen draws a warning triangle there, which the
 * sheet turns into a note.
 */
export const driverDisplayName = (
  driver: Pick<Driver, "name" | "contractType" | "hasActiveContract">,
): string => {
  const glyph =
    driver.hasActiveContract === false ? "" : getDriverContractIndicatorText(driver.contractType);
  const name = driver.name.toUpperCase();
  return glyph ? `[${glyph}] ${name}` : name;
};

/** A unit number as the row shows it — blank when none or the API's "N/A". */
const unitNumber = (value: string | undefined): string | null =>
  value && value !== "N/A" ? value : null;

/**
 * The company chip the screen draws beside a load number or a status label
 * under several companies — its initials, as the chip shows them ("ZL"), after
 * a middle dot: "105974 · ZL", "ENROUTE · ZL". Empty under one company.
 */
export const companyMark = (event: CalendarEvent, showCompany: boolean): string =>
  showCompany && event.company ? ` · ${getInitials(event.company.name)}` : "";

/**
 * The note on an event's Load # / status cell: what the screen says only on
 * hover or in a popover — the truck / trailer at the time (same wording as
 * `AssignmentSnapshotMark`), under several companies the company, and the
 * event's notes (the count badge on screen).
 */
export const eventNote = (event: CalendarEvent, showCompany: boolean): string | undefined => {
  const lines: string[] = [];
  const snapshot = event.assignmentSnapshot;
  if (snapshot) {
    const parts = [
      snapshot.truckNumber ? `truck ${snapshot.truckNumber}` : null,
      snapshot.trailerNumber ? `trailer ${snapshot.trailerNumber}` : null,
    ].filter(Boolean);
    if (parts.length > 0) lines.push(`At the time: ${parts.join(" · ")}`);
  }
  if (showCompany && event.company) lines.push(event.company.name);
  for (const note of event.notes ?? []) lines.push(`Note: ${note.content}`);
  return lines.length > 0 ? lines.join("\n") : undefined;
};

// ── Builder ─────────────────────────────────────────────────────────────────

const gridBorder: WeekSheetBorder = {
  top: GRID_LINE,
  left: GRID_LINE,
  bottom: GRID_LINE,
  right: GRID_LINE,
};

/** The border of sub-row `i` (0..2) of a three-cell block: hairline between the three. */
const subRowBorder = (i: number): WeekSheetBorder => ({
  top: i === 0 ? GRID_LINE : INNER_LINE,
  left: GRID_LINE,
  bottom: i === 2 ? GRID_LINE : INNER_LINE,
  right: GRID_LINE,
});

const centered = { horizontal: "center", vertical: "middle" } as const;
const leftAligned = { horizontal: "left", vertical: "middle" } as const;

export function buildWeekSheetModel({
  days,
  drivers,
  events,
  targets,
  showCompany,
  today,
}: WeekSheetInput): WeekSheetModel {
  const dayCount = days.length;
  const colGross = DAY_START + dayCount;
  const colReach = colGross + 1;
  const colMiles = colGross + 2;
  const colPerMile = colGross + 3;
  const colBalance = colGross + 4;

  const monday = days[0];
  const rows: WeekSheetRow[] = [];
  const merges: WeekSheetMerge[] = [];

  // The name column is content-sized on screen (`useContentColumnWidths`); the
  // sheet grows it to the longest name so a team row's "A / B" is not clipped.
  const longestName = Math.max(0, ...drivers.map((driver) => driverDisplayName(driver).length));
  const columns = [
    COL.idx,
    COL.name,
    COL.truck,
    COL.trailer,
    COL.label,
    ...days.map(() => COL.day),
    COL.gross,
    COL.reach,
    COL.miles,
    COL.perMile,
    COL.balance,
  ].map((px, i) => ({
    width: i === COL_NAME - 1 ? Math.max(colWidth(px), longestName + 2) : colWidth(px),
  }));

  // ── Header ──
  const headerFont: WeekSheetFont = {
    bold: true,
    size: BODY_FONT_SIZE,
    color: WEEK_SHEET_PALETTE.headFg,
  };
  const head = (
    col: number,
    value: string | null,
    fill: HexColor,
    left = false,
  ): WeekSheetCell => ({
    row: 1,
    col,
    value,
    fill,
    font: headerFont,
    align: left ? leftAligned : centered,
    border: gridBorder,
  });
  const headerCells: WeekSheetCell[] = [
    head(COL_IDX, null, WEEK_SHEET_PALETTE.headGreen),
    head(COL_NAME, "Driver Name", WEEK_SHEET_PALETTE.headGreen, true),
    head(COL_TRUCK, "Truck #", WEEK_SHEET_PALETTE.headGreen, true),
    head(COL_TRAILER, "Trailer #", WEEK_SHEET_PALETTE.headGreen, true),
    head(COL_LABEL, null, WEEK_SHEET_PALETTE.headGreen),
    ...days.map((day, i) => {
      const cell = head(
        DAY_START + i,
        format(day, "d MMMM").toUpperCase(),
        WEEK_SHEET_PALETTE.headGreen,
      );
      if (today && isSameDay(day, today)) cell.font = { ...headerFont, underline: true };
      return cell;
    }),
    head(colGross, "Gross", WEEK_SHEET_PALETTE.headBlue),
    head(colReach, "Plan Reach", WEEK_SHEET_PALETTE.headBlue),
    head(colMiles, "Total Miles", WEEK_SHEET_PALETTE.headBlue),
    head(colPerMile, "Per mile", WEEK_SHEET_PALETTE.headBlue),
    head(colBalance, "Total Gross / balance", WEEK_SHEET_PALETTE.headBlue),
  ];
  rows.push({ height: HEADER_H, cells: headerCells });

  // ── Body ──
  const eventsByDriver = groupEventsByDriver(events, drivers);
  const driversByDispatcher = groupDriversByDispatcher(drivers);
  const dispatcherTotals = computeDispatcherTotals(driversByDispatcher);

  const bodyFont = (overrides: WeekSheetFont = {}): WeekSheetFont => ({
    size: BODY_FONT_SIZE,
    color: WEEK_SHEET_PALETTE.fg,
    ...overrides,
  });

  /** A "—" where there is no target to measure against. */
  const noTargetCell = (fill?: HexColor): Omit<WeekSheetCell, "row" | "col"> => ({
    value: NO_TARGET,
    ...(fill && { fill }),
    font: bodyFont({ bold: true, color: WEEK_SHEET_PALETTE.faintFg }),
    align: centered,
    border: gridBorder,
  });

  Object.entries(driversByDispatcher).forEach(([dispatcherName, dispatcherDrivers]) => {
    const total = dispatcherTotals[dispatcherName] ?? { revenue: 0, miles: 0 };
    const reach = targets && total.revenue - dispatcherDrivers.length * targets.grossTarget;
    const perMile = total.miles > 0 ? total.revenue / total.miles : 0;
    const bandRow = rows.length + 1;
    const band = (col: number, value: string | number | null, extra: Partial<WeekSheetCell> = {}) =>
      ({
        row: bandRow,
        col,
        value,
        fill: BAND_FILL,
        font: bodyFont({ bold: true }),
        align: centered,
        border: gridBorder,
        ...extra,
      }) satisfies WeekSheetCell;

    // The name merges over the identity + label columns only; the day columns
    // are plain band cells. The name reads at the left edge, as on screen, and
    // the merge stays clear of any column freeze a later version might add
    // (Google Sheets drops a freeze that cuts through a merge).
    const bandCells: WeekSheetCell[] = [
      band(COL_IDX, dispatcherDrivers.length),
      band(COL_NAME, dispatcherName.toUpperCase(), { align: leftAligned }),
      ...days.map((_, dayIndex) => band(DAY_START + dayIndex, null)),
      band(colGross, total.revenue, { numFmt: MONEY_FMT }),
      reach === null
        ? { row: bandRow, col: colReach, ...noTargetCell(BAND_FILL) }
        : band(colReach, reach, {
            numFmt: SIGNED_MONEY_FMT,
            ...(reach < 0 && {
              font: bodyFont({ bold: true, color: WEEK_SHEET_PALETTE.negative }),
            }),
          }),
      band(colMiles, total.miles, { numFmt: milesFmt(total.miles) }),
      band(colPerMile, perMile, { numFmt: PER_MILE_FMT }),
      band(colBalance, null),
    ];
    rows.push({ height: BAND_H, cells: bandCells });
    merges.push({ top: bandRow, left: COL_NAME, bottom: bandRow, right: COL_LABEL });

    dispatcherDrivers.forEach((driver, index) => {
      const key = driverRowKey(driver);
      const rowEvents = eventsByDriver[key] ?? [];
      const plan = planRowDetails(rowEvents, days);
      const { revenue, miles } = driverMetrics(driver);
      const driverPerMile = miles > 0 ? revenue / miles : 0;
      const planReach = targets && revenue - targets.grossTarget;
      const balance = targets && revenue - miles * targets.rpmTarget;

      const top = rows.length + 1;
      const bottom = top + 2;
      const subRows: WeekSheetCell[][] = [[], [], []];
      const put = (cell: WeekSheetCell) => {
        subRows[cell.row - top]?.push(cell);
      };
      /** One cell spanning the driver's three rows. */
      const merged = (col: number, cell: Omit<WeekSheetCell, "row" | "col">) => {
        put({ row: top, col, ...cell });
        merges.push({ top, left: col, bottom, right: col });
      };

      merged(COL_IDX, {
        value: index + 1,
        font: bodyFont({ color: WEEK_SHEET_PALETTE.mutedFg }),
        align: centered,
        border: gridBorder,
      });
      merged(COL_NAME, {
        value: driverDisplayName(driver),
        font: bodyFont({ bold: true }),
        align: leftAligned,
        border: gridBorder,
        ...(driver.hasActiveContract === false && { note: NO_ACTIVE_CONTRACT }),
      });
      merged(COL_TRUCK, {
        value: unitNumber(driver.truckNumber),
        font: bodyFont({ bold: true }),
        align: leftAligned,
        border: gridBorder,
      });
      merged(COL_TRAILER, {
        value: unitNumber(driver.trailerNumber),
        font: bodyFont({ bold: true }),
        align: leftAligned,
        border: gridBorder,
      });

      ["Rate", "Load #", "Miles"].forEach((label, i) => {
        put({
          row: top + i,
          col: COL_LABEL,
          value: label,
          font: bodyFont({ bold: true, size: LABEL_FONT_SIZE }),
          align: centered,
          border: subRowBorder(i),
        });
      });

      days.forEach((_, dayIndex) => {
        const col = DAY_START + dayIndex;
        const cell = resolveCell(rowEvents, dayIndex, days, plan);

        if (!cell) {
          merged(col, { value: null, border: gridBorder });
          return;
        }

        const { event, kind } = cell;
        const note = eventNote(event, showCompany);

        if (kind === "load") {
          // A draft keeps the sheet's yellow and, with it, the status block's
          // bold uppercase (`.gb-status` wraps the whole cell on screen).
          const isDraft = event.objectType === "draft";
          const draft = isDraft ? STATUS_FILLS["gb-status-draft"] : undefined;
          const figureFont = (extra: WeekSheetFont = {}): WeekSheetFont =>
            bodyFont({
              size: FIGURE_FONT_SIZE,
              ...(draft && { color: draft.text, bold: true }),
              ...extra,
            });
          const fill = draft ? { fill: draft.fill } : {};
          const loadNumber = stripRateSuffix(event.title) + companyMark(event, showCompany);
          put({
            row: top,
            col,
            value: event.revenue ? event.revenue : null,
            numFmt: MONEY_FMT,
            ...fill,
            font: figureFont({ bold: true }),
            align: centered,
            border: subRowBorder(0),
          });
          put({
            row: top + 1,
            col,
            value: isDraft ? loadNumber.toUpperCase() : loadNumber,
            ...fill,
            font: figureFont(),
            align: centered,
            border: subRowBorder(1),
            ...(note && { note }),
          });
          put({
            row: top + 2,
            col,
            value: event.miles ? event.miles : null,
            numFmt: milesFmt(event.miles ?? 0),
            ...fill,
            font: figureFont(),
            align: centered,
            border: subRowBorder(2),
          });
          return;
        }

        const colour =
          kind === "enroute" ? STATUS_FILLS["gb-status-enroute"]! : statusFillOf(event);
        merged(col, {
          value:
            (kind === "enroute" ? ENROUTE_LABEL : (event.title || "").toUpperCase()) +
            companyMark(event, showCompany),
          fill: colour.fill,
          font: bodyFont({ bold: true, color: colour.text }),
          align: centered,
          border: gridBorder,
          ...(note && { note }),
        });
      });

      merged(colGross, {
        value: revenue,
        numFmt: MONEY_FMT,
        font: bodyFont({ bold: true }),
        align: centered,
        border: gridBorder,
      });

      if (planReach === null) {
        merged(colReach, noTargetCell());
      } else {
        merged(colReach, {
          value: planReach,
          numFmt: SIGNED_MONEY_FMT,
          font: bodyFont({
            bold: true,
            ...(planReach < 0 && { color: WEEK_SHEET_PALETTE.negative }),
          }),
          align: centered,
          border: gridBorder,
        });
      }

      merged(colMiles, {
        value: miles,
        numFmt: milesFmt(miles),
        font: bodyFont({ bold: true }),
        align: centered,
        border: gridBorder,
      });
      merged(colPerMile, {
        value: driverPerMile,
        numFmt: PER_MILE_FMT,
        font: bodyFont({ bold: true }),
        align: centered,
        border: gridBorder,
      });

      if (balance === null) {
        merged(colBalance, noTargetCell());
      } else {
        const positive = balance >= 0;
        merged(colBalance, {
          value: balance,
          numFmt: SIGNED_MONEY_FMT,
          fill: positive ? POSITIVE_FILL : NEGATIVE_FILL,
          font: bodyFont({
            bold: true,
            color: positive ? WEEK_SHEET_PALETTE.positive : WEEK_SHEET_PALETTE.negative,
          }),
          align: centered,
          border: gridBorder,
        });
      }

      subRows.forEach((cells) => rows.push({ height: SUB_ROW_H, cells }));
    });
  });

  return {
    name: monday ? weekSheetName(monday) : "Week",
    filename: monday ? weekSheetFilename(monday) : "calendar-week.xlsx",
    columns,
    frozen: { columns: FROZEN_COLUMNS, rows: 1 },
    rows,
    merges,
  };
}
