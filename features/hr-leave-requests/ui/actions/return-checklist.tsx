import { cn } from "@/shared/lib/cn";
import { IconAlertTriangle, IconCheckCircle, IconClipboardCheck } from "@/shared/ui/icons";

import { hasFailedReturnCheck, orderReturnChecklist } from "../../lib/leave-forms";
import type { ReturnCheck } from "../../model/types";

function CheckIcon({ ok }: { ok: boolean | null | undefined }) {
  if (ok === false)
    return <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />;
  if (ok == null) {
    return <IconClipboardCheck className="mt-0.5 size-4 shrink-0 text-label-tertiary" />;
  }
  return <IconCheckCircle className="mt-0.5 size-4 shrink-0 text-label-secondary" />;
}

/** The API's return checklist: failing items on top, `ok: null` reads "Not checked yet". */
export function ReturnChecklist({ items }: { items: ReturnCheck[] }) {
  return (
    <div className="flex flex-col gap-3">
      {hasFailedReturnCheck(items) ? (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          Some checks failed. A card was opened on the task board to follow up before the next load.
        </p>
      ) : null}
      <ul className="divide-y divide-line rounded-md border border-line">
        {orderReturnChecklist(items).map((item) => (
          <li key={item.key} className="flex gap-2.5 px-3 py-2.5">
            <CheckIcon ok={item.ok} />
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm text-label", item.ok === false && "font-medium")}>
                {item.label}
                {item.ok == null ? (
                  <span className="ml-1.5 text-xs font-normal text-label-tertiary">
                    Not checked yet
                  </span>
                ) : null}
              </p>
              {item.detail ? (
                <p className="mt-0.5 text-xs text-label-secondary">{item.detail}</p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
