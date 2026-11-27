import type { ComponentType } from "react";

import type { TemplatePreviewProps } from "../../model/template-registry";

import { Invoice1LayoutPreview } from "./invoice-1-layout-preview";
import { Invoice2LayoutPreview } from "./invoice-2-layout-preview";
import { Invoice3LayoutPreview } from "./invoice-3-layout-preview";
import { Statement1LayoutPreview } from "./statement-1-layout-preview";
import { Statement2LayoutPreview } from "./statement-2-layout-preview";
import { Statement3LayoutPreview } from "./statement-3-layout-preview";
import { Bill1LayoutPreview } from "./bill-1-layout-preview";
import { Bill2LayoutPreview } from "./bill-2-layout-preview";
import { Bill3LayoutPreview } from "./bill-3-layout-preview";

/** Catalog `template.name` → static layout preview component. */
export const layoutPreviewByCatalogName: Partial<
  Record<string, ComponentType<TemplatePreviewProps>>
> = {
  invoice_1: Invoice1LayoutPreview,
  invoice_2: Invoice2LayoutPreview,
  invoice_3: Invoice3LayoutPreview,
  statement_1: Statement1LayoutPreview,
  statement_2: Statement2LayoutPreview,
  statement_3: Statement3LayoutPreview,
  bill_1: Bill1LayoutPreview,
  bill_2: Bill2LayoutPreview,
  bill_3: Bill3LayoutPreview,
};
