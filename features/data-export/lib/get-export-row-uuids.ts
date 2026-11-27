type ExportRowRef = {
  uuid?: string;
  id?: string;
  loadId?: string;
};

/** Resolves API `row_uuids` from a table row (uuid, id, or live-board loadId). */
export const getExportRowUuid = (row: ExportRowRef): string | null => {
  const value = row.uuid ?? row.id ?? row.loadId;
  return value && value.length > 0 ? value : null;
};

export const getExportRowUuids = <T extends ExportRowRef>(rows: T[]): string[] =>
  rows.map(getExportRowUuid).filter((uuid): uuid is string => uuid != null);
