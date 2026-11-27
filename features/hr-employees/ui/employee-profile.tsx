"use client";

import type { EmployeeRead } from "@/shared/api/generated/models";
import { formatDate, titleCase } from "@/shared/lib/format";
import { InfoGrid, type InfoGridItem } from "@/shared/ui";

import { employmentTypeLabel, formatTenure } from "../lib/employee-form.schema";

const names = (items: readonly { name: string }[] | undefined): string | undefined =>
  items?.length ? items.map((item) => item.name).join(", ") : undefined;

/**
 * Who the person is at work: position, role, hire date and tenure, employee or
 * contractor, where they sit (departments, teams, companies), how to reach
 * them. Read-only — position, hire date, employment and notes are changed in
 * the page's Edit dialog; the name, role and access are the member's
 * (Administration → Users).
 */
export function EmployeeProfile({ employee }: { employee: EmployeeRead }) {
  const items: InfoGridItem[] = [
    { label: "Position", value: employee.job_title },
    { label: "Role", value: employee.role?.name ? titleCase(employee.role.name) : undefined },
    { label: "Employment", value: employmentTypeLabel(employee.employment_type) },
    { label: "Hire date", value: employee.hire_date ? formatDate(employee.hire_date) : undefined },
    {
      label: employee.left_on ? "Worked for" : "Tenure",
      value: employee.hire_date ? formatTenure(employee.tenure_months) : undefined,
    },
    ...(employee.left_on ? [{ label: "Last day", value: formatDate(employee.left_on) }] : []),
    { label: "Departments", value: names(employee.departments) },
    { label: "Teams", value: names(employee.teams) },
    { label: "Companies", value: names(employee.companies) },
    { label: "Email", value: employee.email },
    { label: "Phone", value: employee.phone },
    ...(employee.notes
      ? [{ label: "Notes", value: employee.notes, span: "full" } satisfies InfoGridItem]
      : []),
  ];
  return <InfoGrid items={items} columns={3} />;
}
