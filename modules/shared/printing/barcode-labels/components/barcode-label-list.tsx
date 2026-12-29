"use client"

import { PlusIcon, SearchIcon } from "lucide-react"
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs"
import { useMemo, useState } from "react"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { DateTime } from "@/components/date-time"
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
import { useFilterInput } from "@/hooks/use-filter-input"
import { BarcodeLabelRowActions } from "@/modules/shared/printing/barcode-labels/components/barcode-label-actions"
import { BarcodeLabelDialog } from "@/modules/shared/printing/barcode-labels/components/barcode-label-dialog"
import { useBarcodeLabels } from "@/modules/shared/printing/barcode-labels/queries"
import {
  barcodeLabelSortableColumns,
  type BarcodeLabel,
} from "@/modules/shared/printing/barcode-labels/types"
import {
  BarcodeLabelType,
  barcodeLabelTypeLabels,
} from "@/modules/shared/printing/enums"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"

const ALL = "all"

const helper = dataTableColumnHelper<BarcodeLabel>()

function columnsFor(canManage: boolean) {
  return helper.columns([
    helper.accessor("name", {
      header: "Name",
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    helper.accessor("code", { header: "Code" }),
    helper.accessor("type", {
      header: "Type",
      cell: (info) => info.getValue().label,
    }),
    helper.accessor("is_in_use", {
      header: "Printing",
      cell: (info) =>
        info.getValue() ? (
          <Badge variant="success">In use</Badge>
        ) : (
          <Badge variant="outline">Not used</Badge>
        ),
    }),
    helper.accessor("updated_at", {
      header: "Last changed",
      cell: (info) => {
        const updatedAt = info.getValue()
        return updatedAt ? <DateTime value={updatedAt} /> : "—"
      },
    }),
    helper.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <BarcodeLabelRowActions record={row.original} canManage={canManage} />
      ),
    }),
  ])
}

/**
 * Miscellaneous > Barcode & Label: the GoDEX designs every label print uses. Searches
 * code or name and filters by type; permitted users add, edit and delete designs.
 */
export function BarcodeLabelList() {
  const canManage = useCan(SharedPermission.BarcodeLabelManage)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams()
  const [filters, setFilters] = useQueryStates(
    {
      search: parseAsString,
      type: parseAsStringLiteral(Object.values(BarcodeLabelType)),
    },
    { history: "replace" }
  )
  const columns = useMemo(() => columnsFor(canManage), [canManage])
  const [adding, setAdding] = useState(false)

  const searchInputProps = useFilterInput(filters.search, (search) => {
    setFilters({ search })
    resetPage()
  })

  const query = useBarcodeLabels({
    filter: { search: filters.search, type: filters.type },
    sort,
    page,
    per_page: perPage,
  })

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
              {...searchInputProps}
            />
          </InputGroup>
        </Field>
        <Field className="w-40">
          <FieldLabel htmlFor="filter_type">Type</FieldLabel>
          <Select
            value={filters.type ?? ALL}
            onValueChange={(value) => {
              setFilters({
                type:
                  Object.values(BarcodeLabelType).find(
                    (type) => type === value
                  ) ?? null,
              })
              resetPage()
            }}
          >
            <SelectTrigger id="filter_type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All types</SelectItem>
              {Object.values(BarcodeLabelType).map((type) => (
                <SelectItem key={type} value={type}>
                  {barcodeLabelTypeLabels[type]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {canManage ? (
          <Button className="ml-auto" onClick={() => setAdding(true)}>
            <PlusIcon data-icon="inline-start" />
            Add a Label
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
        sortableColumns={barcodeLabelSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No labels found"
      />

      {adding ? (
        <BarcodeLabelDialog record={null} open onOpenChange={setAdding} />
      ) : null}
    </div>
  )
}
