import {
  Bot,
  Fuel,
  Plus,
  Receipt,
  Route,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/shared/lib/cn";

/** A template's icon by its category (the library's own emoji are not used). */
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  dispatching: Route,
  safety: ShieldCheck,
  hr: Users,
  accounting: Receipt,
  fleet: Truck,
  fuel: Fuel,
};

export const categoryIcon = (category?: string | null): LucideIcon =>
  (category && CATEGORY_ICONS[category]) || Sparkles;

export { Bot as AgentGlyph, Plus as CreateGlyph };

/** The square icon tile of an agent card: green for your agents, blue for templates. */
export function AgentIconTile({
  icon: Icon,
  tone,
  className,
}: {
  icon: LucideIcon;
  tone: "green" | "blue";
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg text-white",
        tone === "green" ? "bg-accent-green" : "bg-primary",
        className,
      )}
    >
      <Icon className="size-4" strokeWidth={2} />
    </span>
  );
}
