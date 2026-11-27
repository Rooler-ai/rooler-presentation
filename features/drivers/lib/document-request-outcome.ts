/**
 * What to tell the user after asking a driver for a document. The backend answers
 * the same shape whether it created the request or found one already open (it
 * reminds the driver then), and says with `driver_bot_linked` whether anyone was
 * actually told — a driver without the Rooler bot never hears the ask.
 */
export interface DocumentRequestOutcomeInput {
  docLabel: string;
  driverName: string;
  /** The returned request already sat in the open list before the call. */
  alreadyOpen: boolean;
  driverBotLinked: boolean | null | undefined;
}

export interface DocumentRequestOutcome {
  tone: "success" | "warning";
  message: string;
}

export function documentRequestOutcome({
  docLabel,
  driverName,
  alreadyOpen,
  driverBotLinked,
}: DocumentRequestOutcomeInput): DocumentRequestOutcome {
  if (driverBotLinked === false) {
    return {
      tone: "warning",
      message: `Saved, but ${driverName} hasn't connected the Rooler bot — ask them another way.`,
    };
  }
  if (alreadyOpen) {
    return {
      tone: "success",
      message: `${docLabel} was already requested — ${driverName} has been reminded.`,
    };
  }
  return { tone: "success", message: `${docLabel} requested from ${driverName} in Telegram.` };
}
