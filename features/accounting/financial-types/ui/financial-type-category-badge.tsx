"use client";

import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";
import type { FinancialTypeCategory } from "@/shared/api/generated/models";

import { FINANCIAL_TYPE_CATEGORY_ACCENTS, FINANCIAL_TYPE_CATEGORY_LABELS } from "../model/labels";

export function FinancialTypeCategoryBadge({ category }: { category: FinancialTypeCategory }) {
  return (
    <Badge variant="outline" className={cn(FINANCIAL_TYPE_CATEGORY_ACCENTS[category])}>
      {FINANCIAL_TYPE_CATEGORY_LABELS[category] ?? category}
    </Badge>
  );
}
