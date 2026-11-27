import { Skeleton } from "@/shared/ui/components/skeleton";
import { cn } from "@/shared/lib/cn";

type DetailSkeletonProps = {
  rows: number;
  /** У мобильного drawer скелетона часто есть pt-4 у обёртки */
  variant?: "drawer" | "sheet";
};

export const DetailSkeleton = ({ rows, variant = "sheet" }: DetailSkeletonProps) => (
  <div className={cn("space-y-4", variant === "drawer" && "pt-4")}>
    <Skeleton className="mb-2 h-8 w-48" />
    <Skeleton className="h-4 w-full" />
    <Skeleton className="mb-4 mt-4 h-px w-full" />
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-6 w-full" />
      </div>
    ))}
  </div>
);
