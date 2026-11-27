"use client";

import { FormModal } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useInspectionFmcsaRecord } from "../hooks/use-board-queries";
import { formatBoardLongDay } from "../lib/dates";

/**
 * "See what FMCSA has" (G4: no design) — the live `GET …/fmcsa` lookup, read
 * only: FMCSA's report, the USDOT it was charged to, its vehicles and
 * violations. `found: false` shows the server's `reason` as sent.
 */
export function FmcsaRecordDialog({
  inspectionUuid,
  onOpenChange,
}: {
  inspectionUuid: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { data, isPending, isError } = useInspectionFmcsaRecord(inspectionUuid);
  const record = data?.fmcsa;

  return (
    <FormModal
      open={inspectionUuid !== null}
      onOpenChange={onOpenChange}
      title="What FMCSA has"
      size="md"
    >
      {isPending ? (
        <div className="flex flex-col gap-2" aria-hidden>
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : isError || !data ? (
        <p className="text-sm text-label-secondary">Couldn’t reach FMCSA for this inspection.</p>
      ) : !data.found || !record ? (
        <p className="text-sm text-label">
          {data.reason ??
            `FMCSA has no inspection with report number ${data.report_number ?? "—"}.`}
        </p>
      ) : (
        <div className="flex flex-col gap-4 text-sm text-label">
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-x-5 gap-y-2.5">
            <Fact term="Report number" value={record.report_number ?? data.report_number ?? "—"} />
            <Fact term="Date" value={formatBoardLongDay(record.inspection_date)} />
            <Fact
              term="Level"
              value={
                [record.level ? `Level ${record.level}` : null, record.level_name]
                  .filter(Boolean)
                  .join(" · ") || "—"
              }
            />
            <Fact term="Location" value={record.location ?? "—"} />
            <Fact
              term="Charged to USDOT"
              value={data.fmcsa_dot_number ? String(data.fmcsa_dot_number) : "—"}
              danger={data.dot_number_matches_company === false}
            />
            <Fact term="Carrier name on report" value={record.reported_carrier_name ?? "—"} />
          </dl>

          {data.dispute?.reason ? (
            <p className="rounded-[10px] border border-accent-red/40 bg-accent-red/5 px-3.5 py-3">
              {data.dispute.reason}
            </p>
          ) : null}

          {record.vehicles?.length ? (
            <section className="flex flex-col gap-1.5">
              <h3 className="text-[13px] font-semibold">Vehicles</h3>
              <ul className="flex flex-col gap-1 text-[13px]">
                {record.vehicles.map((vehicle, index) => (
                  <li key={`${vehicle.vin ?? "unit"}-${index}`}>
                    {[
                      vehicle.unit_type,
                      vehicle.company_unit_number ? `unit ${vehicle.company_unit_number}` : null,
                      vehicle.vin,
                      [vehicle.license_state, vehicle.license_plate].filter(Boolean).join(" "),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="flex flex-col gap-1.5">
            <h3 className="text-[13px] font-semibold">Violations</h3>
            {record.violations?.length ? (
              <ul className="flex flex-col gap-1.5 text-[13px]">
                {record.violations.map((violation, index) => (
                  <li key={`${violation.code ?? "v"}-${index}`}>
                    <span className="font-mono font-medium">{violation.code ?? "—"}</span>
                    {violation.out_of_service ? (
                      <span className="ms-2 text-accent-red">Out of service</span>
                    ) : null}
                    {violation.description ? (
                      <span className="text-label-secondary"> · {violation.description}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-label-secondary">No violations.</p>
            )}
          </section>
        </div>
      )}
    </FormModal>
  );
}

function Fact({ term, value, danger }: { term: string; value: string; danger?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-xs text-label-secondary">{term}</dt>
      <dd className={danger ? "font-medium text-accent-red" : "font-medium text-label"}>{value}</dd>
    </div>
  );
}
