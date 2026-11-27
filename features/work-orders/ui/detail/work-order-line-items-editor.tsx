"use client";

import { useMemo, useRef, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { cn } from "@/shared/lib/cn";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";

import { useUpdateWorkOrderMutation } from "../../hooks/use-work-order-mutations";
import {
  computeCharge,
  computeLineItemTotal,
  computeLinesSubtotal,
} from "../../lib/line-item-math";
import { formatWoMoney } from "../../lib/formatters";
import { LINE_ITEM_KIND_OPTIONS } from "../../model/status-config";
import type {
  WorkOrderLineItemCreate,
  WorkOrderLineItemListRead,
  WorkOrderRead,
} from "../../model/types";

interface EditRow {
  key: string;
  task_name: string;
  line_kind: string;
  parts_cost: string;
  parts_qty: string;
  labor_cost: string;
  labor_hours: string;
  note: string;
}

const blankRow = (key: string): EditRow => ({
  key,
  task_name: "",
  line_kind: "parts",
  parts_cost: "",
  parts_qty: "",
  labor_cost: "",
  labor_hours: "",
  note: "",
});

export function WorkOrderLineItemsEditor({
  workOrder,
  lineItems,
  onDone,
}: {
  workOrder: WorkOrderRead;
  lineItems: WorkOrderLineItemListRead[];
  onDone: () => void;
}) {
  const keyRef = useRef(0);
  const nextKey = () => `row-${keyRef.current++}`;

  const [rows, setRows] = useState<EditRow[]>(() =>
    lineItems.map((li) => ({
      key: nextKey(),
      task_name: li.task_name ?? "",
      line_kind: li.line_kind ?? "parts",
      parts_cost: li.parts_cost ?? "",
      parts_qty: li.parts_qty ?? "",
      labor_cost: li.labor_cost ?? "",
      labor_hours: li.labor_hours ?? "",
      note: li.note ?? "",
    })),
  );
  const [taxIsPercent, setTaxIsPercent] = useState(workOrder.tax_is_percent);
  const [taxValue, setTaxValue] = useState(workOrder.tax_value ?? "");
  const [feeIsPercent, setFeeIsPercent] = useState(workOrder.fee_is_percent);
  const [feeValue, setFeeValue] = useState(workOrder.fee_value ?? "");

  const update = useUpdateWorkOrderMutation();

  const setCell = (key: string, field: keyof EditRow, value: string) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));

  const addRow = () => setRows((prev) => [...prev, blankRow(nextKey())]);
  const removeRow = (key: string) => setRows((prev) => prev.filter((r) => r.key !== key));

  // Live preview (server recomputes authoritatively on save).
  const preview = useMemo(() => {
    const subtotal = computeLinesSubtotal(rows);
    const tax = computeCharge(subtotal, taxValue, taxIsPercent);
    const fee = computeCharge(subtotal, feeValue, feeIsPercent);
    return { subtotal, tax, fee, grand: subtotal + tax + fee };
  }, [rows, taxValue, taxIsPercent, feeValue, feeIsPercent]);

  const handleSave = async () => {
    const line_items: WorkOrderLineItemCreate[] = rows.map((r) => ({
      task_name: r.task_name.trim() || null,
      line_kind: r.line_kind as WorkOrderLineItemCreate["line_kind"],
      parts_cost: r.parts_cost || "0",
      parts_qty: r.parts_qty || "0",
      labor_cost: r.labor_cost || "0",
      labor_hours: r.labor_hours || "0",
      note: r.note.trim() || null,
    }));
    try {
      await update.mutateAsync({
        uuid: workOrder.uuid,
        data: {
          line_items,
          tax_is_percent: taxIsPercent,
          tax_value: taxValue || "0",
          fee_is_percent: feeIsPercent,
          fee_value: feeValue || "0",
        },
      });
      showSuccessToast("Line items saved");
      onDone();
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-md border border-border/60">
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-xs text-muted-foreground">
            <tr className="text-left">
              <th className="px-2 py-2 font-medium">Task</th>
              <th className="px-2 py-2 font-medium">Kind</th>
              <th className="px-2 py-2 font-medium">Parts $</th>
              <th className="px-2 py-2 font-medium">Qty</th>
              <th className="px-2 py-2 font-medium">Labor $</th>
              <th className="px-2 py-2 font-medium">Hrs</th>
              <th className="px-2 py-2 font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-border/40">
                <td className="px-2 py-1.5">
                  <Input
                    value={r.task_name}
                    onChange={(e) => setCell(r.key, "task_name", e.target.value)}
                    placeholder="Task"
                    className="h-8"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <Select value={r.line_kind} onValueChange={(v) => setCell(r.key, "line_kind", v)}>
                    <SelectTrigger className="h-8 w-28">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LINE_ITEM_KIND_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>
                <td className="px-2 py-1.5">
                  <Input
                    value={r.parts_cost}
                    onChange={(e) => setCell(r.key, "parts_cost", e.target.value)}
                    inputMode="decimal"
                    className="h-8 w-24"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <Input
                    value={r.parts_qty}
                    onChange={(e) => setCell(r.key, "parts_qty", e.target.value)}
                    inputMode="decimal"
                    className="h-8 w-20"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <Input
                    value={r.labor_cost}
                    onChange={(e) => setCell(r.key, "labor_cost", e.target.value)}
                    inputMode="decimal"
                    className="h-8 w-24"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <Input
                    value={r.labor_hours}
                    onChange={(e) => setCell(r.key, "labor_hours", e.target.value)}
                    inputMode="decimal"
                    className="h-8 w-20"
                  />
                </td>
                <td className="px-2 py-1.5 font-medium tabular-nums">
                  {formatWoMoney(String(computeLineItemTotal(r)))}
                </td>
                <td className="px-2 py-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    onClick={() => removeRow(r.key)}
                    aria-label="Remove line item"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Button type="button" variant="outline" size="sm" onClick={addRow} className="gap-1.5">
        <Plus className="size-4" />
        Add line item
      </Button>

      {/* Taxes & fees + preview totals */}
      <div className="ml-auto w-full max-w-sm space-y-2 text-sm">
        <div className="flex items-center justify-between text-muted-foreground">
          <span>Subtotal</span>
          <span className="tabular-nums text-foreground">
            {formatWoMoney(String(preview.subtotal))}
          </span>
        </div>
        <ChargeRow
          label="Tax"
          isPercent={taxIsPercent}
          onToggle={setTaxIsPercent}
          value={taxValue}
          onValue={setTaxValue}
          amount={preview.tax}
        />
        <ChargeRow
          label="Fee"
          isPercent={feeIsPercent}
          onToggle={setFeeIsPercent}
          value={feeValue}
          onValue={setFeeValue}
          amount={preview.fee}
        />
        <div className="flex items-center justify-between border-t border-border/60 pt-2 font-semibold">
          <span>Total (preview)</span>
          <span className="tabular-nums">{formatWoMoney(String(preview.grand))}</span>
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-border/40 pt-3">
        <Button type="button" variant="outline" onClick={onDone} disabled={update.isPending}>
          Cancel
        </Button>
        <Button type="button" onClick={() => void handleSave()} disabled={update.isPending}>
          {update.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save
        </Button>
      </div>
    </div>
  );
}

function ChargeRow({
  label,
  isPercent,
  onToggle,
  value,
  onValue,
  amount,
}: {
  label: string;
  isPercent: boolean;
  onToggle: (next: boolean) => void;
  value: string;
  onValue: (next: string) => void;
  amount: number;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1.5">
        <div className="flex overflow-hidden rounded-md border border-border/60">
          {(["$", "%"] as const).map((sym) => {
            const active = sym === "%" ? isPercent : !isPercent;
            return (
              <button
                key={sym}
                type="button"
                onClick={() => onToggle(sym === "%")}
                className={cn(
                  "px-2 py-1 text-xs",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent",
                )}
              >
                {sym}
              </button>
            );
          })}
        </div>
        <Input
          value={value}
          onChange={(e) => onValue(e.target.value)}
          inputMode="decimal"
          className="h-8 w-20"
        />
        <span className="w-20 tabular-nums text-foreground">{formatWoMoney(String(amount))}</span>
      </div>
    </div>
  );
}
