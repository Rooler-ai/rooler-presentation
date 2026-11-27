/**
 * Folds a burst of calls into one: `run` fires `quietMs` after the last call,
 * but never later than `maxWaitMs` after the first, so a steady stream still
 * lands. `cancel` drops a pending run.
 */
export const foldCalls = (
  run: () => void,
  { quietMs, maxWaitMs }: { quietMs: number; maxWaitMs: number },
) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let firstAt: number | null = null;

  const fire = () => {
    timer = null;
    firstAt = null;
    run();
  };

  return {
    schedule() {
      const now = Date.now();
      firstAt ??= now;
      if (timer) clearTimeout(timer);
      timer = setTimeout(fire, Math.max(0, Math.min(quietMs, firstAt + maxWaitMs - now)));
    },
    cancel() {
      if (timer) clearTimeout(timer);
      timer = null;
      firstAt = null;
    },
  };
};
