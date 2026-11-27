/**
 * What a company is agreeing to before it asks for a trading relationship
 * (Figma 3457:45843) — the left half of the setup form.
 *
 * The two cost sections name no figure. The design quotes a setup fee and a
 * per-load rate, but those are commercial terms: they belong in whatever Rooler
 * sends back on this request, not hard-coded into a form that ships ahead of
 * them. Drop the numbers in here once they are settled.
 */
const SECTIONS: { title: string; body: string }[] = [
  {
    title: "EDI Overview",
    body: 'EDI, or "Electronic Data Interchange", lets trading partners exchange load tenders, statuses and invoices machine to machine — no email, no re-keying.',
  },
  {
    title: "EDI Integration",
    body: "Rooler trades with any EDI-capable system through Orderful, for sending and receiving load tenders.",
  },
  {
    title: "EDI Setup",
    body: "Setup covers configuring the connection, mapping documents with the trading partner, and certifying the link before it carries real freight.",
  },
  {
    title: "Setup Cost",
    body: "A one-time fee per trading partner covers configuration, data mapping, testing, certification and training. Rooler confirms the figure in reply to this request.",
  },
  {
    title: "Load Cost",
    body: "Accepted load tenders are billed monthly, per trading partner. Rooler confirms the rate in reply to this request.",
  },
  {
    title: "Note",
    body: "Rooler is not liable for fees charged by third-party VAN services, or for costs you or your trading partner incur.",
  },
];

export function EdiSetupInfoPanel({ className }: { className?: string }) {
  return (
    <div
      className={
        className ??
        "flex flex-col overflow-hidden rounded-xl border border-line bg-surface-card text-sm/5"
      }
    >
      {SECTIONS.map((section, index) => (
        <section key={section.title} className={index > 0 ? "border-t border-line p-3" : "p-3"}>
          <h3 className="font-semibold text-label">{section.title}</h3>
          <p className="text-label-secondary">{section.body}</p>
        </section>
      ))}
    </div>
  );
}
