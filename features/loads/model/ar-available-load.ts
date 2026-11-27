import type { ArAvailableLoadRead, FileRead, FolderRead } from "@/shared/api/generated/models";

import {
  formatWaypointPlace,
  toLoadRowTags,
  toLoadStop,
  type LoadRowTag,
  type LoadStop,
} from "./row-parts";

/**
 * A pickup/delivery stop, in the same shape the AP settlement load lines use.
 * Shared with the loads board — both endpoints return the same `WaypointBrief`.
 */
export type ArLoadStop = LoadStop;

/** What `TagBadge` needs — the list already embeds all of it. */
export type ArLoadTagSummary = LoadRowTag;

export interface ArLoadFileSummary {
  uuid: string;
  name: string;
  /** Storage path — what the download opens. */
  path: string;
}

/** A folder that actually holds files, with the files flattened for download. */
export interface ArLoadFolderSummary {
  uuid: string;
  name: string;
  files: ArLoadFileSummary[];
}

/**
 * A row in the AR "add loads to batch" picker.
 *
 * Deliberately its own shape rather than the loads-table `LoadRow`: the endpoint
 * carries no trip — no truck, trailer or miles — so reusing the loads mapper
 * here would type-check through a cast and then render empty columns. The picker
 * maps only what it is actually given.
 */
export interface ArAvailableLoadRow {
  id: string;
  /**
   * The **load's** uuid — what "add to batch" submits and what the row links to.
   *
   * Not `ArAvailableLoadRead.uuid`: every candidate here already has a pending
   * invoice, and the endpoint now returns that invoice row, whose `uuid` is the
   * *invoice's*. Reading `.uuid` straight off the response would submit invoice
   * ids as load ids — accepted-looking and silently wrong, not a 4xx.
   */
  uuid: string;
  internalId: string;
  loadNumber: string;
  /** The pending invoice's own uuid (`ArAvailableLoadRead.uuid`) — what the invoice number links to. */
  invoiceUuid: string;
  /** Minted when the load completes, so a candidate here already has one. */
  invoiceNumber: string;
  status: string;
  rate: number | null;
  /** Fees already marked `include_on_invoice` — money this load bills beyond its rate. */
  invoicedFeesTotal: number | null;
  brokerName: string;
  brokerId: string;
  dispatcherName: string;
  /** For the dispatcher link in the table; empty when the load has none. */
  dispatcherId: string;
  driverNames: string;
  pickup: ArLoadStop | null;
  delivery: ArLoadStop | null;
  tags: ArLoadTagSummary[];
  /** Only folders containing at least one file, for the Files column. */
  folders: ArLoadFolderSummary[];
}

/** @deprecated Use `formatWaypointPlace` from `./row-parts` — same function. */
export const formatArWaypointPlace = formatWaypointPlace;

const flattenFiles = (folder: FolderRead): FileRead[] => [
  ...(folder.files ?? []),
  ...(folder.folders ?? []).flatMap(flattenFiles),
];

/**
 * Folders that actually hold a file, gathered recursively — the picker shows
 * one chip per such folder so an empty folder tree reads as "no documents"
 * rather than a row of meaningless icons.
 */
export const summarizeArLoadFolders = (folders: FolderRead[] | undefined): ArLoadFolderSummary[] =>
  (folders ?? [])
    .map((folder) => ({
      uuid: folder.uuid,
      name: folder.name,
      files: flattenFiles(folder).map((file) => ({
        uuid: file.uuid,
        name: file.original_filename,
        path: file.path,
      })),
    }))
    .filter((folder) => folder.files.length > 0);

/**
 * Icon colour per folder, so POD / BOL / Rate confirmation are distinguishable
 * at a glance. Keyed by name and stable across rows — the same folder is always
 * the same colour — with a hash fallback for company-created folders.
 */
const FOLDER_ACCENTS = [
  "text-emerald-600",
  "text-sky-600",
  "text-amber-600",
  "text-violet-600",
  "text-rose-600",
  "text-teal-600",
] as const;

export const folderAccentClass = (name: string): string => {
  const key = name.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return FOLDER_ACCENTS[hash % FOLDER_ACCENTS.length]!;
};

/** `"1800.00"` → `1800`; anything unparseable reads as "no rate" rather than NaN. */
const toRate = (value: string | null | undefined): number | null => {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const mapArAvailableLoadToRow = (load: ArAvailableLoadRead): ArAvailableLoadRow => ({
  id: load.load.uuid,
  uuid: load.load.uuid,
  internalId: load.load.internal_id ?? "",
  loadNumber: load.load.load_number ?? "",
  invoiceUuid: load.uuid,
  invoiceNumber: load.invoice_number ?? "",
  // The invoice row names these for the invoice's point of view: the raw load
  // status is `load_status`, and the load's rate arrives as the line's amount.
  status: load.load_status ?? "",
  rate: toRate(load.line_amount),
  invoicedFeesTotal: toRate(load.invoiced_fees_total),
  brokerName: load.load_broker?.name ?? "",
  brokerId: load.load_broker?.uuid ?? "",
  dispatcherName: load.dispatcher?.user?.full_name ?? "",
  dispatcherId: load.dispatcher?.uuid ?? "",
  driverNames: (load.drivers ?? [])
    .map((d) => d.name ?? "")
    .filter(Boolean)
    .join(", "),
  pickup: toLoadStop(load.first_waypoint),
  delivery: toLoadStop(load.last_waypoint),
  tags: toLoadRowTags(load.tags),
  folders: summarizeArLoadFolders(load.folders),
});

/**
 * Open a load document. Mirrors the shared files panels' default handler —
 * the file's storage path is a signed URL, so a new tab is the download.
 */
export const downloadArLoadFile = (file: ArLoadFileSummary): void => {
  if (file.path) window.open(String(file.path), "_blank", "noopener,noreferrer");
};
