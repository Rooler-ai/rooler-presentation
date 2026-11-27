import type { EventColor } from "../model/types";

export const objectTypeLabel = (type: string) => {
  if (type === "load") return "Load";
  if (type === "draft") return "Draft";
  return "Event";
};

export const objectTypeBadgeVariant = (type: string): "default" | "secondary" | "outline" => {
  if (type === "load") return "default";
  if (type === "draft") return "secondary";
  return "outline";
};

export const colorOptions: Array<{
  value: EventColor;
  label: string;
  bgClass: string;
  borderClass: string;
}> = [
  {
    value: "blue",
    label: "Blue",
    bgClass: "bg-blue-400 data-[state=checked]:bg-blue-400",
    borderClass: "border-blue-400 data-[state=checked]:border-blue-400",
  },
  {
    value: "violet",
    label: "Violet",
    bgClass: "bg-violet-400 data-[state=checked]:bg-violet-400",
    borderClass: "border-violet-400 data-[state=checked]:border-violet-400",
  },
  {
    value: "rose",
    label: "Rose",
    bgClass: "bg-rose-400 data-[state=checked]:bg-rose-400",
    borderClass: "border-rose-400 data-[state=checked]:border-rose-400",
  },
  {
    value: "cyan",
    label: "Cyan",
    bgClass: "bg-cyan-400 data-[state=checked]:bg-cyan-400",
    borderClass: "border-cyan-400 data-[state=checked]:border-cyan-400",
  },
  {
    value: "orange",
    label: "Orange",
    bgClass: "bg-orange-400 data-[state=checked]:bg-orange-400",
    borderClass: "border-orange-400 data-[state=checked]:border-orange-400",
  },
];
