"use client"

import { useMemo, useState } from "react"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"
import {
  ActiveBadge,
  MasterListToolbar,
  useMasterListFilters,
} from "@/modules/shared/test-catalog/components/master-list-toolbar"
import { SampleTypeRowActions } from "@/modules/shared/test-catalog/sample-types/components/sample-type-actions"
import { SampleTypeDialog } from "@/modules/shared/test-catalog/sample-types/components/sample-type-dialog"
import { useSampleTypes } from "@/modules/shared/test-catalog/sample-types/queries"
import {
  sampleTypeSortableColumns,
  type SampleType,
} from "@/modules/shared/test-catalog/sample-types/types"

const helper = dataTableColumnHelper<SampleType>()

function columnsFor(canUpdate: boolean) {
  return helper.columns([
    helper.accessor("code", {
      header: "Code",
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    helper.accessor("name", { header: "Name" }),
    helper.accessor("test_items_count", {
      header: "Exams",
      cell: (info) => info.getValue() ?? 0,
    }),
    helper.accessor("is_active", {
      header: "Status",
      cell: (info) => <ActiveBadge active={info.getValue()} />,
    }),
    ...(canUpdate
      ? [
          helper.display({
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row }) => (
              <SampleTypeRowActions sampleType={row.original} />
            ),
          }),
        ]
      : []),
  ])
}

/**
 * Diagnostic System > Configuration > Sample Types: searches code or name, filters by status, and
 * lets permitted users add and edit sample types in a dialog.
 */
export function SampleTypeList() {
  const canCreate = useCan(SharedPermission.TestItemCreate)
  const canUpdate = useCan(SharedPermission.TestItemUpdate)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams()
  const filters = useMasterListFilters(resetPage)
  const columns = useMemo(() => columnsFor(canUpdate), [canUpdate])
  const [adding, setAdding] = useState(false)
  const query = useSampleTypes({
    filter: filters.filter,
    sort,
    page,
    per_page: perPage,
  })

  return (
    <div className="flex flex-col gap-4">
      <MasterListToolbar
        filters={filters}
        searchPlaceholder="Code or name"
        addLabel="Add sample type"
        onAdd={canCreate ? () => setAdding(true) : undefined}
      />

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
        sortableColumns={sampleTypeSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No sample types found"
      />

      {adding ? (
        <SampleTypeDialog sampleType={null} open onOpenChange={setAdding} />
      ) : null}
    </div>
  )
}
