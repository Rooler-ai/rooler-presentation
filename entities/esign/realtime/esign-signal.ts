import type { HiringChangedSignal } from "@/shared/realtime/types";

/** A commit over 50 changes arrives as one signal of this kind: refetch everything. */
export const BULK_HIRING_KIND = "hiring.bulk_changed";

/** The entity hiring names when a signature package changed. */
export const ESIGN_PACKAGE_ENTITY = "esign_package";

/** Does this `hiring.changed` signal move anything the E-sign section shows? */
export const isEsignSignal = (signal: Pick<HiringChangedSignal, "entity" | "kind">): boolean =>
  signal.entity === ESIGN_PACKAGE_ENTITY || signal.kind === BULK_HIRING_KIND;
