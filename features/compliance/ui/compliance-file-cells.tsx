"use client";

import { useState } from "react";

import { formatDate } from "@/shared/lib/format";
import { Input } from "@/shared/ui/components/input";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { ComplianceStatus, type ComplianceRecordUpsert } from "@/shared/api/generated/models";

import type { ComplianceFile } from "../model";
import { ComplianceDateField } from "./compliance-date-field";

const STATUS_OPTIONS: { value: ComplianceStatus; label: string }[] = [
  { value: ComplianceStatus.pending, label: "Pending" },
  { value: ComplianceStatus.approved, label: "Approved" },
  { value: ComplianceStatus.rejected, label: "Rejected" },
];

/** Saves a single compliance field (upsert semantics — only the sent field is applied). */
export type SaveComplianceFile = (fileUuid: string, payload: ComplianceRecordUpsert) => void;

/**
 * Editable cells keep their own local state, so they stay controlled even though
 * the data grid memoizes cells by row identity. Each field saves independently.
 */

export function ComplianceStatusCell({
  file,
  onSave,
}: {
  file: ComplianceFile;
  onSave: SaveComplianceFile;
}) {
  const canUpdate = useCan(PERMISSIONS.COMPLIANCE_UPDATE);
  const [value, setValue] = useState<ComplianceStatus | "">(file.compliance?.status ?? "");

  if (!canUpdate) {
    return (
      <span className="text-sm">
        {STATUS_OPTIONS.find((option) => option.value === value)?.label ?? "—"}
      </span>
    );
  }

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        const status = next as ComplianceStatus;
        setValue(status);
        onSave(file.uuid, { status });
      }}
    >
      <SelectTrigger className="h-8 w-[140px]">
        <SelectValue placeholder="Set status" />
      </SelectTrigger>
      <SelectContent>
        {STATUS_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function ComplianceDateCell({
  file,
  field,
  onSave,
}: {
  file: ComplianceFile;
  field: "issue_date" | "expiry_date";
  onSave: SaveComplianceFile;
}) {
  const canUpdate = useCan(PERMISSIONS.COMPLIANCE_UPDATE);
  const [value, setValue] = useState(file.compliance?.[field] ?? "");

  if (!canUpdate) return <span className="text-sm">{formatDate(value)}</span>;

  return (
    <ComplianceDateField
      value={value}
      onChange={(iso) => {
        const next = iso || null;
        setValue(iso);
        onSave(file.uuid, field === "issue_date" ? { issue_date: next } : { expiry_date: next });
      }}
    />
  );
}

export function ComplianceNotesCell({
  file,
  onSave,
}: {
  file: ComplianceFile;
  onSave: SaveComplianceFile;
}) {
  const canUpdate = useCan(PERMISSIONS.COMPLIANCE_UPDATE);
  const [value, setValue] = useState(file.compliance?.notes ?? "");

  if (!canUpdate) {
    return <span className="block min-w-[180px] truncate text-sm">{value.trim() || "—"}</span>;
  }

  return (
    <Input
      value={value}
      placeholder="Add notes…"
      className="h-8 min-w-[180px]"
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => {
        if (value !== (file.compliance?.notes ?? "")) {
          onSave(file.uuid, { notes: value || null });
        }
      }}
    />
  );
}
