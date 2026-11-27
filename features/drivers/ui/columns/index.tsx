"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import {
  BadgeCheck,
  CalendarDays,
  CalendarPlus,
  FileCheck,
  Clock,
  Hash,
  Home,
  Percent,
  Headset,
  Heart,
  IdCardLanyard,
  Mail,
  MapPin,
  Phone,
  Radio,
  ShieldCheck,
  Star,
  Tag,
  TriangleAlert,
  Truck,
  Type,
  User,
  UserCheck,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { FaTrailer } from "react-icons/fa";
import { LuCircleDashed } from "react-icons/lu";
import type { IconType } from "react-icons";

import { TagBadgeList } from "@/entities/tag";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import {
  CompanyBadge,
  companyColumn,
  EntityLink,
  TableExpiryDateCell,
  TableWarningsCell,
} from "@/shared/ui";

import {
  CONTRACT_TYPE_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  TRACKING_SOURCE_OPTIONS,
} from "../../lib/driver-detail-view";
import type { DriverRow } from "../../model/driver";
import { QUALIFICATION_CELLS } from "../../model/qualification";
import {
  CanDriveCell,
  QualificationDueCell,
  QualificationStatusCell,
  SafetyScoreCell,
} from "../qualification/qualification-table-cells";
import { CoDriverCell } from "./co-driver-cell";
import { DispatcherCell } from "./dispatcher-cell";
import { DriverStatusCell } from "./driver-status-cell";
import { EmploymentStatusCell } from "./employment-status-cell";
import { FullNameCell } from "./full-name-cell";
import { HomeCell } from "./home-cell";
import { RatingCell } from "./rating-cell";
import { Text } from "./text-cell";
import type { DriverColumnActions } from "./types";

export { type DriverColumnActions } from "./types";

/** `value` → label, for the enum columns whose options already exist per feature. */
const labelOf = (
  options: ReadonlyArray<{ value: string; label: string }>,
  value: string | null,
): string | null => (value ? (options.find((o) => o.value === value)?.label ?? value) : null);

/**
 * `showIcons` is per-table: the design-refresh header is the drag dots plus a
 * plain label, matching Fuel > Transactions and Tolls.
 */
const HeaderLabel = ({
  icon: Icon,
  label,
  showIcons = true,
}: {
  icon: LucideIcon | IconType;
  label: string;
  showIcons?: boolean;
}) => (
  <span className="flex items-center gap-1.5">
    {showIcons ? <Icon className="h-3.5 w-3.5 shrink-0 opacity-60" /> : null}
    {label}
  </span>
);

/**
 * The drivers board — one value per column, in the app's table look (plain
 * label-colour text, links for other records, `StatusBadge` dots for states, a
 * muted dash for a blank).
 *
 * `enableSorting` is deliberately absent on every column: `withServerSortability`
 * rewrites the flag from the live `query-config.sortable` (see
 * `DRIVER_SORT_FIELDS`), so declaring it here would only contradict what ships.
 *
 * Order is by how often a dispatcher scans the column, not by how the DTO is
 * laid out: identity and assignment first, then status, then the HR/compliance
 * block, then the personal and audit fields the gear menu is there to hide.
 */
export function getColumns(actions: DriverColumnActions): ColumnDef<DriverRow>[] {
  const header = (icon: LucideIcon | IconType, label: string) =>
    function DriverColumnHeader() {
      return <HeaderLabel icon={icon} label={label} showIcons={actions.showHeaderIcons ?? true} />;
    };

  const columns = baseColumns(actions, header);
  if (!actions.qualification) return columns;

  // The qualification cells already say what the two expiry columns said (and
  // more — the later of record and document, review, "expires today"). So does
  // Warnings: the backend builds it from the same two expiries only
  // (`row_warnings.driver_warnings`), so it stays just for users without
  // compliance:read, who see no qualification cells.
  const replaced = new Set(["licenseExpiresOn", "medCardExpiresOn", "warnings"]);
  const kept = columns.filter((column) => !column.id || !replaced.has(column.id));
  const [name, ...rest] = kept;
  return [name!, ...qualificationColumns(header), ...rest];
}

type HeaderFactory = (icon: LucideIcon | IconType, label: string) => () => React.JSX.Element;

/** Which date a qualification cell is about — its column's header. */
const DUE_LABELS = {
  cdl: "CDL expires",
  medical_card: "Medical card expires",
  annual_mvr: "Annual MVR due",
  clearinghouse: "Clearinghouse due",
} as const;

/**
 * Type, Can drive, then CDL / Medical card / Annual MVR / Clearinghouse — each
 * its status and its date — and the safety score: `include=qualification` only.
 */
function qualificationColumns(header: HeaderFactory): ColumnDef<DriverRow>[] {
  const icons = {
    cdl: IdCardLanyard,
    medical_card: Heart,
    annual_mvr: FileCheck,
    clearinghouse: ShieldCheck,
  } as const;
  return [
    {
      id: "qualification_type",
      accessorFn: (row) => row.qualification?.type_line ?? null,
      header: header(Type, "Type"),
      cell: ({ row }) => <Text value={row.original.qualification?.type_line} />,
      size: 200,
      minSize: 150,
    },
    {
      id: "qualification_can_drive",
      accessorFn: (row) => row.qualification?.can_drive ?? null,
      header: header(UserCheck, "Can drive"),
      cell: ({ row }) => <CanDriveCell qualification={row.original.qualification} />,
      size: 160,
      minSize: 140,
    },
    ...QUALIFICATION_CELLS.flatMap(({ key, label }): ColumnDef<DriverRow>[] => [
      {
        id: `qualification_${key}`,
        accessorFn: (row) => row.qualification?.[key]?.label ?? null,
        header: header(icons[key], label),
        cell: ({ row }) => <QualificationStatusCell cell={row.original.qualification?.[key]} />,
        size: 160,
        minSize: 130,
      },
      {
        id: `qualification_${key}_due`,
        accessorFn: (row) => row.qualification?.[key]?.due_on ?? null,
        header: header(CalendarDays, DUE_LABELS[key]),
        cell: ({ row }) => <QualificationDueCell cell={row.original.qualification?.[key]} />,
        size: 200,
        minSize: 150,
      },
    ]),
    {
      id: "qualification_safety_score",
      accessorFn: (row) => row.qualification?.safety_score ?? null,
      header: header(ShieldCheck, "Safety score"),
      cell: ({ row }) => <SafetyScoreCell qualification={row.original.qualification} />,
      size: 150,
      minSize: 120,
    },
  ];
}

/** `hiring_case` rows have no driver record: driver-only cells read empty. */
const isCase = (row: DriverRow) => row.rowKind === "hiring_case";

function baseColumns(actions: DriverColumnActions, header: HeaderFactory): ColumnDef<DriverRow>[] {
  return [
    {
      id: "fullName",
      accessorKey: "fullName",
      header: header(User, "Full Name"),
      cell: ({ row }) => (
        <span className="flex min-w-0 items-center gap-2">
          <FullNameCell row={row.original} driverHref={actions.driverHref} />
          {/* Pool drivers are listed under every selection: the page's inline
              Assign sits by the name, and with no Company column (one
              company) the Unassigned pill does too. */}
          {row.original.isInPool ? (
            <>
              {actions.showCompany ? null : (
                <CompanyBadge company={null} className="shrink-0 text-xs" />
              )}
              {actions.renderPoolAction?.(row.original)}
            </>
          ) : null}
        </span>
      ),
      size: 220,
      minSize: 180,
      enableHiding: false,
    },
    // Only under several companies; "Unassigned" for a pool driver. A hiring
    // case (the qualification list's onboarding rows) is nobody's driver yet
    // and the roster row names no company, so its cell stays empty.
    ...(actions.showCompany
      ? [
          {
            ...companyColumn<DriverRow>((row) => row.company),
            cell: ({ row }) =>
              row.original.rowKind === "hiring_case" ? null : (
                <CompanyBadge company={row.original.company} />
              ),
          } satisfies ColumnDef<DriverRow>,
        ]
      : []),
    {
      id: "warnings",
      accessorKey: "warnings",
      header: header(TriangleAlert, "Warnings"),
      cell: ({ row }) => <TableWarningsCell warnings={row.original.warnings} />,
      size: 120,
      minSize: 100,
    },
    {
      id: "coDriverName",
      accessorKey: "coDriverName",
      header: header(Users, "Co-Driver"),
      cell: ({ row }) => (
        <CoDriverCell
          coDriverName={row.original.coDriverName}
          coDriverId={row.original.coDriverId}
        />
      ),
      size: 200,
      minSize: 160,
    },
    {
      id: "paymentAllocation",
      accessorKey: "paymentAllocation",
      header: header(Percent, "Pay split"),
      // This driver's own split, not the co-driver's — the API has no split for
      // the other side. Only on a team, as the Main tab's card shows it: a solo
      // driver's stored allocation is not a split.
      cell: ({ row }) => (
        <Text
          value={
            row.original.coDriverName.trim() && row.original.paymentAllocation != null
              ? `${row.original.paymentAllocation}%`
              : null
          }
        />
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "truckNumber",
      accessorKey: "truckNumber",
      header: header(Truck, "Truck Number"),
      cell: ({ row }) =>
        row.original.truckId && row.original.truckNumber.trim() ? (
          <EntityLink href={actions.truckHref(row.original.truckId)}>
            {row.original.truckNumber}
          </EntityLink>
        ) : (
          <Text value={row.original.truckNumber} />
        ),
      size: 140,
      minSize: 120,
    },
    {
      id: "trailerNumber",
      accessorKey: "trailerNumber",
      header: header(FaTrailer, "Trailer Number"),
      cell: ({ row }) =>
        row.original.trailerId && row.original.trailerNumber.trim() ? (
          <EntityLink href={actions.trailerHref(row.original.trailerId)}>
            {row.original.trailerNumber}
          </EntityLink>
        ) : (
          <Text value={row.original.trailerNumber} />
        ),
      size: 140,
      minSize: 120,
    },
    {
      id: "loadNumber",
      accessorKey: "loadNumber",
      header: header(Hash, "Load Number"),
      cell: ({ row }) => <Text value={row.original.loadNumber} />,
      size: 140,
      minSize: 120,
    },
    {
      id: "dispatcherName",
      accessorKey: "dispatcherName",
      header: header(Headset, "Dispatcher"),
      cell: ({ row }) => (
        <DispatcherCell
          dispatcherName={row.original.dispatcherName}
          managingTeam={row.original.managingTeam}
          dispatcherId={row.original.dispatcherId}
        />
      ),
      size: 160,
      minSize: 140,
    },
    {
      id: "employmentStatus",
      accessorKey: "employmentStatus",
      header: header(IdCardLanyard, "Employment Status"),
      cell: ({ row }) =>
        isCase(row.original) ? (
          <Text value={null} />
        ) : (
          <EmploymentStatusCell status={row.original.employmentStatus} />
        ),
      size: 180,
      minSize: 160,
    },
    {
      id: "driverStatus",
      accessorKey: "driverStatus",
      header: header(LuCircleDashed, "Driver Status"),
      cell: ({ row }) =>
        isCase(row.original) ? (
          <Text value={null} />
        ) : (
          <DriverStatusCell
            driverId={row.original.id}
            status={row.original.driverStatus}
            disabled={!actions.canUpdate}
          />
        ),
      size: 180,
      minSize: 160,
    },
    {
      id: "contractType",
      accessorKey: "contractType",
      header: header(FileCheck, "Contract Type"),
      // Same name as the Contract card row; the API field is
      // `driver_contract_type` and it is derived from the active contract.
      cell: ({ row }) => <Text value={labelOf(CONTRACT_TYPE_OPTIONS, row.original.contractType)} />,
      size: 180,
      minSize: 150,
    },
    {
      id: "licenseExpiresOn",
      accessorKey: "licenseExpiresOn",
      header: header(IdCardLanyard, "CDL Expires"),
      cell: ({ row }) => (
        <TableExpiryDateCell
          expiresOn={row.original.licenseExpiresOn}
          missingLabel={row.original.licenseExpiresOn ? undefined : "No CDL on file"}
        />
      ),
      size: 170,
      minSize: 150,
    },
    {
      id: "medCardExpiresOn",
      accessorKey: "medCardExpiresOn",
      header: header(Heart, "Medical Card"),
      cell: ({ row }) => (
        <TableExpiryDateCell
          expiresOn={row.original.medCardExpiresOn}
          missingLabel={row.original.medCardExpiresOn ? undefined : "No medical card"}
        />
      ),
      size: 170,
      minSize: 150,
    },
    {
      id: "phone",
      accessorKey: "phone",
      header: header(Phone, "Phone"),
      cell: ({ row }) => <Text value={row.original.phone} />,
      size: 150,
      minSize: 130,
    },
    {
      id: "secondaryPhone",
      accessorKey: "secondaryPhone",
      header: header(Phone, "Phone 2"),
      cell: ({ row }) => <Text value={row.original.secondaryPhone} />,
      size: 150,
      minSize: 130,
    },
    {
      id: "email",
      accessorKey: "email",
      header: header(Mail, "Email"),
      cell: ({ row }) => <Text value={row.original.email} />,
      size: 220,
      minSize: 180,
    },
    {
      id: "home",
      accessorKey: "homeCity",
      header: header(MapPin, "Home"),
      cell: ({ row }) => (
        <HomeCell
          city={row.original.homeCity}
          state={row.original.homeState}
          fullAddress={row.original.fullHomeAddress}
        />
      ),
      size: 180,
      minSize: 140,
    },
    {
      id: "homeStreet",
      accessorKey: "homeStreet",
      header: header(Home, "Home street"),
      cell: ({ row }) => <Text value={row.original.homeStreet} />,
      size: 200,
      minSize: 160,
    },
    {
      id: "rating",
      accessorKey: "rating",
      header: header(Star, "Rating"),
      cell: ({ row }) => <RatingCell rating={row.original.rating} />,
      size: 110,
      minSize: 90,
    },
    {
      id: "isPrimary",
      accessorKey: "isPrimary",
      header: header(BadgeCheck, "Seat"),
      // The name cell already badges the primary seat; spelling it out is what
      // makes the column filterable-looking and scannable on a team roster.
      cell: ({ row }) => (
        <Text
          value={isCase(row.original) ? null : row.original.isPrimary ? "Primary" : "Secondary"}
        />
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "localDriver",
      accessorKey: "localDriver",
      header: header(MapPin, "Local Driver"),
      cell: ({ row }) => (
        <Text value={isCase(row.original) ? null : row.original.localDriver ? "Yes" : "No"} />
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "trackingSource",
      accessorKey: "trackingSource",
      header: header(Radio, "Tracking"),
      cell: ({ row }) => (
        <Text
          value={
            isCase(row.original)
              ? null
              : labelOf(TRACKING_SOURCE_OPTIONS, row.original.trackingSource)
          }
        />
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "tags",
      accessorKey: "tags",
      header: header(Tag, "Tags"),
      cell: ({ row }) => <TagBadgeList tags={row.original.tags} />,
      size: 200,
      minSize: 160,
    },
    {
      id: "dateOfBirth",
      accessorKey: "dateOfBirth",
      header: header(CalendarDays, "Birth Date"),
      cell: ({ row }) => (
        <Text value={row.original.dateOfBirth && formatDate(row.original.dateOfBirth)} />
      ),
      size: 140,
      minSize: 120,
    },
    {
      id: "gender",
      accessorKey: "gender",
      header: header(UserRound, "Gender"),
      cell: ({ row }) => <Text value={labelOf(GENDER_OPTIONS, row.original.gender)} />,
      size: 120,
      minSize: 100,
    },
    {
      id: "maritalStatus",
      accessorKey: "maritalStatus",
      header: header(Heart, "Marital Status"),
      cell: ({ row }) => (
        <Text value={labelOf(MARITAL_STATUS_OPTIONS, row.original.maritalStatus)} />
      ),
      size: 170,
      minSize: 140,
    },
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: header(CalendarPlus, "Added"),
      cell: ({ row }) => (
        <Text value={row.original.createdAt ? formatDate(row.original.createdAt) : null} />
      ),
      size: 140,
      minSize: 120,
    },
    {
      id: "updatedAt",
      accessorKey: "updatedAt",
      header: header(Clock, "Last Updated"),
      cell: ({ row }) => (
        <Text value={row.original.updatedAt ? formatDateTime(row.original.updatedAt) : null} />
      ),
      size: 180,
      minSize: 150,
    },
  ];
}
