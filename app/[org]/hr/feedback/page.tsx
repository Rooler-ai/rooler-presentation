import { FeedbackTable } from "@features/hr-feedback";

/** HR Feedback inbox — feedback drivers and employees leave from the mobile app. */
export default function HrFeedbackPage() {
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Feedback</h1>
        <p className="text-sm text-muted-foreground">
          What drivers and employees say about their teammates and departments. Acknowledge each
          entry to mark it reviewed.
        </p>
      </header>
      <FeedbackTable />
    </div>
  );
}
