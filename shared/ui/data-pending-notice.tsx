import { cn } from "@/shared/lib/cn";

export type DataPendingNoticeProps = {
  /** What would be here — "Fleet stats", "Daily miles". */
  title: string;
  /**
   * Why it isn't, in the operator's terms. Say what is missing, not which
   * ticket tracks it: a dispatcher reading "BAC-306" learns nothing.
   */
  detail: string;
  className?: string;
};

/**
 * Stands in for a section whose data source does not exist yet.
 *
 * The point is to say so. A section like this used to render invented figures —
 * a mileage, a fuel cost — which read exactly like real ones and quietly became
 * the number someone planned against. A dashed, deliberately unstyled box
 * cannot be mistaken for data.
 *
 * Use it wherever the design draws a surface the backend cannot fill yet; when
 * the endpoint lands, the whole component goes away with the notice.
 */
export function DataPendingNotice({ title, detail, className }: DataPendingNoticeProps) {
  return (
    <div
      className={cn(
        "flex min-h-[120px] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line px-6 py-8 text-center",
        className,
      )}
    >
      <p className="text-sm/5 font-semibold text-label-secondary">{title}</p>
      <p className="max-w-[42ch] text-sm/5 font-medium text-label-tertiary">{detail}</p>
    </div>
  );
}
