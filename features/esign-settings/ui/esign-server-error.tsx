/** A dialog's refusal from the backend (422 …), shown as sent above the form. */
export function EsignServerError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-xl border border-accent-red/30 bg-accent-red/10 px-3 py-2.5 text-sm font-medium text-accent-red"
    >
      {message}
    </p>
  );
}
