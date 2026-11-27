/**
 * Hover highlight for invoice preview regions.
 * Uses an absolutely positioned ::before inside the node so fill + stroke stay inside the box
 * (avoids ring-offset / outer ring clipped by overflow). Pointer-events stay on real content.
 */
export const invoicePreviewHighlightCn = (
  paramKey: string,
  highlightedParamKey: string | null | undefined,
  baseClassName = "",
): string => {
  const overlay =
    "isolate relative z-[100] rounded-md before:pointer-events-none before:absolute before:inset-0 before:z-[1] before:rounded-md before:bg-primary/25 before:ring-2 before:ring-inset before:ring-primary before:content-[''] before:transition-opacity before:duration-200";
  const active = highlightedParamKey === paramKey;
  return [baseClassName, active ? overlay : ""].filter(Boolean).join(" ");
};
