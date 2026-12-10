"use client"

import { PlusIcon, SearchIcon } from "lucide-react"
import { parseAsBoolean, parseAsString, useQueryStates } from "nuqs"
import { useEffect, useMemo, useState } from "react"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { Money } from "@/components/money"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"
import { ConsumableRowActions } from "@/modules/shared/test-catalog/consumables/components/consumable-actions"
import { ConsumableDialog } from "@/modules/shared/test-catalog/consumables/components/consumable-dialog"
import { useConsumables } from "@/modules/shared/test-catalog/consumables/queries"
import {
  consumableSortableColumns,
  type ConsumableRecord,
} from "@/modules/shared/test-catalog/consumables/types"
import {
  ConsumableRole,
  consumableRoleLabels,
} from "@/modules/shared/test-catalog/enums"

const helper = dataTableColumnHelper<ConsumableRecord>()

/** The list's columns, the actions menu only for users who may edit. */
function columnsFor(canUpdate: boolean) {
  return helper.columns([
    helper.accessor("code", {
      header: "Code",
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    helper.accessor("name", { header: "Name" }),
    helper.accessor("consumable_role", {
      header: "Type",
      cell: (info) => consumableRoleLabels[info.getValue()],
    }),
    helper.accessor("rate", {
      header: "Rate",
      cell: (info) => <Money paisa={info.getValue()} />,
    }),
    helper.accessor("is_active", {
      header: "Status",
      cell: (info) =>
        info.getValue() ? (
          <Badge variant="success">Active</Badge>
        ) : (
          <Badge variant="destructive">Inactive</Badge>
        ),
    }),
    ...(canUpdate
      ? [
          helper.display({
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row }) => <ConsumableRowActions record={row.original} />,
          }),
        ]
      : []),
  ])
}

const ALL = "all"
const ACTIVE = "active"
const INACTIVE = "inactive"

const roleValues = Object.values(ConsumableRole) as string[]

/**
 * Diagnostic System > Configuration > Consumables: the needles, tubes and containers a bill's Add
 * Vacuette adds. Searches code or name and filters by type and status; permitted users add
 * consumables, and edit, activate or deactivate them from the row menu.
 */
export function ConsumableList() {
  const canCreate = useCan(SharedPermission.TestItemCreate)
  const canUpdate = useCan(SharedPermission.TestItemUpdate)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams()
  const [filters, setFilters] = useQueryStates(
    { search: parseAsString, role: parseAsString, active: parseAsBoolean },
    { history: "replace" }
  )
  const columns = useMemo(() => columnsFor(canUpdate), [canUpdate])
  const [adding, setAdding] = useState(false)

  const [searchInput, setSearchInput] = useState(filters.search ?? "")
  const debouncedSearch = useDebouncedValue(searchInput)

  useEffect(() => {
    const search = debouncedSearch.trim() || null
    if (search !== filters.search) {
      setFilters({ search })
      resetPage()
    }
  }, [debouncedSearch, filters.search, setFilters, resetPage])

  const role =
    filters.role && roleValues.includes(filters.role)
      ? (filters.role as ConsumableRole)
      : null

  const query = useConsumables({
    filter: {
      search: filters.search,
      consumable_role: role,
      is_active: filters.active,
    },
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
              placeholder="Code or name"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </InputGroup>
        </Field>
        <Field className="w-52">
          <FieldLabel htmlFor="filter_role">Type</FieldLabel>
          <Select
            value={role ?? ALL}
            onValueChange={(value) => {
              setFilters({ role: value === ALL ? null : value })
              resetPage()
            }}
          >
            <SelectTrigger id="filter_role">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All types</SelectItem>
              {Object.entries(consumableRoleLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field className="w-40">
          <FieldLabel htmlFor="filter_status">Status</FieldLabel>
          <Select
            value={statusValue}
            onValueChange={(value) => {
              setFilters({ active: value === ALL ? null : value === ACTIVE })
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
        {canCreate ? (
          <Button className="ml-auto" onClick={() => setAdding(true)}>
            <PlusIcon data-icon="inline-start" />
            Add consumable
          </Button>
        ) : null}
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
        sortableColumns={consumableSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No consumables found"
      />

      {adding ? (
        <ConsumableDialog record={null} open onOpenChange={setAdding} />
      ) : null}
    </div>
  )
}
