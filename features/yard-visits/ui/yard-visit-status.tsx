import { yardVisitStatusInfo } from "../model/labels";

/** The visit's status as a dot and its label. */
export function YardVisitStatus({ status }: { status: string }) {
  const info = yardVisitStatusInfo(status);
  return (
    <span className="inline-flex items-center gap-1.5 text-label">
      <span
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: info.color }}
        aria-hidden="true"
      />
      {info.label}
    </span>
  );
}
