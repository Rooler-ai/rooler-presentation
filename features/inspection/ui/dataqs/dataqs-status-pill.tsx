import { OutlineStatusBadge } from "@/shared/ui";

import { DATAQS_TONE_PILL_CLASS, dataqsStatusLabel, dataqsStatusTone } from "../../lib/dataqs";

/** Where a DataQs request stands — draft / filed / under review / accepted / denied / withdrawn. */
export function DataQsStatusPill({ status }: { status: string | null | undefined }) {
  const tone = dataqsStatusTone(status);
  return (
    <OutlineStatusBadge
      label={dataqsStatusLabel(status)}
      showCheck={tone === "ok"}
      className={DATAQS_TONE_PILL_CLASS[tone]}
    />
  );
}
