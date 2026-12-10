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
import { UrgentDeliveryItemRowActions } from "@/modules/shared/test-catalog/urgent-delivery-items/components/urgent-delivery-item-actions"
import { UrgentDeliveryItemDialog } from "@/modules/shared/test-catalog/urgent-delivery-items/components/urgent-delivery-item-dialog"
import { useUrgentDeliveryItems } from "@/modules/shared/test-catalog/urgent-delivery-items/queries"
import { urgentLinesLabel } from "@/modules/shared/test-catalog/urgent-delivery-items/schemas"
import {
  urgentDeliveryItemSortableColumns,
  type UrgentDeliveryItemRecord,
} from "@/modules/shared/test-catalog/urgent-delivery-items/types"

const helper = dataTableColumnHelper<UrgentDeliveryItemRecord>()

/** The list's columns, the actions menu only for users who may edit. */
function columnsFor(canUpdate: boolean) {
  return helper.columns([
    helper.accessor("code", {
      header: "Code",
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    helper.accessor("name", { header: "Name" }),
    helper.accessor("urgent_min_lines", {
      header: "Urgent tests",
      cell: ({ row }) =>
        urgentLinesLabel(
          row.original.urgent_min_lines,
          row.original.urgent_max_lines
        ),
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
            cell: ({ row }) => (
              <UrgentDeliveryItemRowActions record={row.original} />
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
 * Diagnostic System > Configuration > Urgent Delivery: the charges a bill carries for its urgent
 * exam lines. Searches code or name and filters by status; permitted users add items, and edit,
 * activate or deactivate them from the row menu.
 */
export function UrgentDeliveryItemList() {
  const canCreate = useCan(SharedPermission.TestItemCreate)
  const canUpdate = useCan(SharedPermission.TestItemUpdate)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams()
  const [filters, setFilters] = useQueryStates(
    { search: parseAsString, active: parseAsBoolean },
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

  const query = useUrgentDeliveryItems({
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
              placeholder="Code or name"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </InputGroup>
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
            Add urgent delivery item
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
        sortableColumns={urgentDeliveryItemSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No urgent delivery items found"
      />

      {adding ? (
        <UrgentDeliveryItemDialog record={null} open onOpenChange={setAdding} />
      ) : null}
    </div>
  )
}
