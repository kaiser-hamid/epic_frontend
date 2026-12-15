"use client"

import { SearchIcon } from "lucide-react"
import { parseAsBoolean, parseAsString, useQueryStates } from "nuqs"
import { useMemo, useState } from "react"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { Money } from "@/components/money"
import { Badge } from "@/components/ui/badge"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useFilterInput } from "@/hooks/use-filter-input"
import { HealthPackageRowActions } from "@/modules/shared/billing/health-packages/components/health-package-actions"
import { healthPackageListHref } from "@/modules/shared/billing/health-packages/components/health-package-form"
import { HealthPackageViewDialog } from "@/modules/shared/billing/health-packages/components/health-package-view-dialog"
import { useHealthPackages } from "@/modules/shared/billing/health-packages/queries"
import {
  healthPackageSortableColumns,
  healthPackageGenderLabels,
  type HealthPackage,
} from "@/modules/shared/billing/health-packages/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"
import { TestItemKind } from "@/modules/shared/test-catalog/enums"

const helper = dataTableColumnHelper<HealthPackage>()

/** Why an active package is not offered on bills today, or null when it is (or is inactive). */
function notBillableReason(record: HealthPackage): string | null {
  if (!record.is_active || record.is_billable) {
    return null
  }
  if (record.totals.is_priced_above_total) {
    return "Price above today's total"
  }
  return "An item is inactive"
}

/** The package's name (opens its view) over its exams. */
function PackageNameCell({
  record,
  canManage,
}: {
  record: HealthPackage
  canManage: boolean
}) {
  const [open, setOpen] = useState(false)
  const exams = record.items.filter(
    (item) => item.kind !== TestItemKind.Consumable
  )

  return (
    <div className="flex min-w-0 flex-col items-start">
      <button
        type="button"
        className="text-left font-medium underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
        onClick={() => setOpen(true)}
      >
        {record.name}
      </button>
      <span className="max-w-md truncate text-xs text-muted-foreground">
        {exams.length} {exams.length === 1 ? "exam" : "exams"}:{" "}
        {exams.map((exam) => exam.name).join(", ")}
      </span>
      <HealthPackageViewDialog
        record={record}
        open={open}
        onOpenChange={setOpen}
        editHref={
          canManage ? `${healthPackageListHref}/${record.id}/edit` : undefined
        }
      />
    </div>
  )
}

function columnsFor(canManage: boolean) {
  return helper.columns([
    helper.accessor("name", {
      header: "Package",
      cell: ({ row }) => (
        <PackageNameCell record={row.original} canManage={canManage} />
      ),
    }),
    helper.accessor("gender", {
      header: "For",
      cell: (info) => healthPackageGenderLabels[info.getValue()],
    }),
    helper.accessor((row) => row.totals.total_amount, {
      id: "total_amount",
      header: "Total today",
      cell: (info) => <Money paisa={info.getValue()} />,
    }),
    helper.accessor("package_price", {
      header: "Package price",
      cell: (info) => <Money paisa={info.getValue()} className="font-medium" />,
    }),
    helper.accessor((row) => row.totals.discount_amount, {
      id: "discount_amount",
      header: "Discount",
      cell: (info) => <Money paisa={info.getValue() ?? 0} />,
    }),
    helper.accessor("delivery_hours", {
      header: "Delivery",
      cell: (info) => `${info.getValue()}h`,
    }),
    helper.accessor("is_active", {
      header: "Status",
      cell: ({ row }) => {
        const reason = notBillableReason(row.original)
        return (
          <div className="flex flex-wrap gap-1">
            {row.original.is_active ? (
              <Badge variant="success">Active</Badge>
            ) : (
              <Badge variant="destructive">Inactive</Badge>
            )}
            {reason ? <Badge variant="warning">{reason}</Badge> : null}
          </div>
        )
      },
    }),
    ...(canManage
      ? [
          helper.display({
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row }) => (
              <HealthPackageRowActions record={row.original} />
            ),
          }),
        ]
      : []),
  ])
}

const ALL = "all"
const ACTIVE = "active"
const INACTIVE = "inactive"

/**
 * Marketing > Health Packages: every package with its exams, today's total, its price and the
 * discount that gives. Searches the name and filters by status; an active package the catalog
 * has moved away from (price above today's total, an inactive item) is flagged, as it is not
 * offered on bills until edited. Permitted users edit and activate / deactivate from the row menu.
 */
export function HealthPackageList() {
  const canManage = useCan(SharedPermission.HealthPackageManage)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams()
  const [filters, setFilters] = useQueryStates(
    { search: parseAsString, active: parseAsBoolean },
    { history: "replace" }
  )
  const columns = useMemo(() => columnsFor(canManage), [canManage])

  const searchInputProps = useFilterInput(filters.search, (search) => {
    setFilters({ search })
    resetPage()
  })

  const query = useHealthPackages({
    filter: { search: filters.search, is_active: filters.active },
    sort,
    page,
    per_page: perPage,
  })

  const statusValue =
    filters.active === null ? ALL : filters.active ? ACTIVE : INACTIVE

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field className="w-64">
          <FieldLabel htmlFor="filter_search">Search</FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              id="filter_search"
              placeholder="Package name"
              {...searchInputProps}
            />
          </InputGroup>
        </Field>
        <Field className="w-40">
          <FieldLabel htmlFor="filter_status">Status</FieldLabel>
          <Select
            value={statusValue}
            onValueChange={(next) => {
              setFilters({ active: next === ALL ? null : next === ACTIVE })
              resetPage()
            }}
          >
            <SelectTrigger id="filter_status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              <SelectItem value={ACTIVE}>Active</SelectItem>
              <SelectItem value={INACTIVE}>Inactive</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </div>

      <DataTable
        columns={columns}
        data={query.data?.data}
        meta={query.data?.meta}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        sort={sort}
        onSortChange={setSort}
        sortableColumns={healthPackageSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No health packages found"
      />
    </div>
  )
}
