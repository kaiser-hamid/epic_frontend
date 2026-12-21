"use client"

import { useMemo, useState } from "react"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"
import { CollectionTimeRowActions } from "@/modules/shared/test-catalog/collection-times/components/collection-time-actions"
import { CollectionTimeDialog } from "@/modules/shared/test-catalog/collection-times/components/collection-time-dialog"
import { useCollectionTimes } from "@/modules/shared/test-catalog/collection-times/queries"
import {
  collectionTimeSortableColumns,
  type CollectionTime,
} from "@/modules/shared/test-catalog/collection-times/types"
import {
  ActiveBadge,
  MasterListToolbar,
  useMasterListFilters,
} from "@/modules/shared/test-catalog/components/master-list-toolbar"

const helper = dataTableColumnHelper<CollectionTime>()

function columnsFor(canUpdate: boolean) {
  return helper.columns([
    helper.accessor("sort_order", { header: "Order" }),
    helper.accessor("name", {
      header: "Name",
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    helper.accessor("minutes_after", {
      header: "Due after",
      cell: (info) => {
        const minutes = info.getValue()
        return minutes === null ? "—" : `${minutes} min`
      },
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
              <CollectionTimeRowActions collectionTime={row.original} />
            ),
          }),
        ]
      : []),
  ])
}

/**
 * Diagnostic System > Configuration > Collection Times: searches the name, filters by status,
 * and lets permitted users add and edit collection times in a dialog.
 */
export function CollectionTimeList() {
  const canCreate = useCan(SharedPermission.TestItemCreate)
  const canUpdate = useCan(SharedPermission.TestItemUpdate)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams()
  const filters = useMasterListFilters(resetPage)
  const columns = useMemo(() => columnsFor(canUpdate), [canUpdate])
  const [adding, setAdding] = useState(false)
  const query = useCollectionTimes({
    filter: filters.filter,
    sort,
    page,
    per_page: perPage,
  })

  return (
    <div className="flex flex-col gap-4">
      <MasterListToolbar
        filters={filters}
        searchPlaceholder="Name"
        addLabel="Add collection time"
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
        sortableColumns={collectionTimeSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No collection times found"
      />

      {adding ? (
        <CollectionTimeDialog
          collectionTime={null}
          open
          onOpenChange={setAdding}
        />
      ) : null}
    </div>
  )
}
