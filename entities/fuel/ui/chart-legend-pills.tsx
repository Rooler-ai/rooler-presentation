/** A dot-and-label legend, right-aligned over a chart (Figma 1483:109112). */
export function ChartLegendPills({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex items-center justify-end gap-4">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5 text-sm text-label-secondary">
          <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}
