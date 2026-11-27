import { LeaveRequestsTable } from "@features/hr-leave-requests";

export default function HrLeaveRequestPage() {
  return (
    // Edge to edge: the tenant shell's padding is cancelled here and reapplied
    // around the table, as on every other section list.
    <div className="relative -mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        <LeaveRequestsTable />
      </div>
    </div>
  );
}
