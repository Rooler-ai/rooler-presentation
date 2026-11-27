import { useEffect, useState } from "react";

/**
 * Returns `value` only after it has stopped changing for `delayMs`. Use to keep
 * an input responsive while deferring the work it drives (e.g. search requests).
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
