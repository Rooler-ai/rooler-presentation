import { writeDriverMetaNote, type DriverMetaNoteKey } from "./driver-meta";

/**
 * The notes of a no-load row (Origin/Delivery, Appointment, Note) are keys of
 * ONE string, the driver's `meta`, and a save sends the whole string. A cell
 * builds it from the row's copy, which only catches up when `driver_updated`
 * or a refetch lands — so a second note saved right after the first (tab to
 * the next cell) was built from the old copy and wiped the first.
 *
 * This remembers, per driver, the last string this tab sent and the row copy
 * it was built from. While the row still shows that old copy, the next save
 * builds on what was sent; once the row moves on (the server's answer, anyone
 * else's change), the row is the truth again. Saves for one driver also go out
 * one after another, so a slower earlier request cannot land on top of a later one.
 */
const lastSent = new Map<string, { seen: string | null; sent: string | null }>();
const queues = new Map<string, Promise<unknown>>();

/** The `meta` a save for this driver must start from, given the row's current copy. */
export function metaToBuildOn(driverUuid: string, rowMeta: string | null): string | null {
  const last = lastSent.get(driverUuid);
  return last && last.seen === rowMeta ? last.sent : rowMeta;
}

/**
 * Writes one note key into a driver's `meta` through `send`, building on the
 * freshest string known and after any save of the same driver still in flight.
 */
export function writeDriverNote(
  driver: { uuid: string; meta: string | null },
  metaKey: DriverMetaNoteKey,
  note: string,
  send: (driverUuid: string, meta: string | null) => Promise<unknown>,
): Promise<unknown> {
  const next = writeDriverMetaNote(metaToBuildOn(driver.uuid, driver.meta), metaKey, note);
  lastSent.set(driver.uuid, { seen: driver.meta, sent: next });
  const run = (queues.get(driver.uuid) ?? Promise.resolve())
    .catch(() => undefined)
    .then(() => send(driver.uuid, next));
  queues.set(driver.uuid, run);
  void run
    .catch(() => {
      // A refused save was not stored: forget it, so the next one starts from the row.
      if (lastSent.get(driver.uuid)?.sent === next) lastSent.delete(driver.uuid);
    })
    .finally(() => {
      if (queues.get(driver.uuid) === run) queues.delete(driver.uuid);
    });
  return run;
}

/** Test seam: forget everything remembered. */
export function resetDriverNoteWrites(): void {
  lastSent.clear();
  queues.clear();
}
