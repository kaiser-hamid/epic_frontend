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
import { ReportGroupRowActions } from "@/modules/shared/test-catalog/report-groups/components/report-group-actions"
import { ReportGroupDialog } from "@/modules/shared/test-catalog/report-groups/components/report-group-dialog"
import { useReportGroups } from "@/modules/shared/test-catalog/report-groups/queries"
import {
  reportGroupSortableColumns,
  type ReportGroup,
} from "@/modules/shared/test-catalog/report-groups/types"

const helper = dataTableColumnHelper<ReportGroup>()

function columnsFor(canUpdate: boolean) {
  return helper.columns([
    helper.accessor("sort_order", { header: "Order" }),
    helper.accessor("name", {
      header: "Name",
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    helper.accessor("report_header", {
      header: "Report header",
      cell: (info) => info.getValue() ?? "—",
    }),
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
              <ReportGroupRowActions reportGroup={row.original} />
            ),
          }),
        ]
      : []),
  ])
}

/**
 * Diagnostic System > Configuration > Report Groups: searches the name or header, filters by
 * status, and lets permitted users add and edit report groups in a dialog.
 */
export function ReportGroupList() {
  const canCreate = useCan(SharedPermission.TestItemCreate)
  const canUpdate = useCan(SharedPermission.TestItemUpdate)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams()
  const filters = useMasterListFilters(resetPage)
  const columns = useMemo(() => columnsFor(canUpdate), [canUpdate])
  const [adding, setAdding] = useState(false)
  const query = useReportGroups({
    filter: filters.filter,
    sort,
    page,
    per_page: perPage,
  })

  return (
    <div className="flex flex-col gap-4">
      <MasterListToolbar
        filters={filters}
        searchPlaceholder="Name or header"
        addLabel="Add report group"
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
        sortableColumns={reportGroupSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No report groups found"
      />

      {adding ? (
        <ReportGroupDialog reportGroup={null} open onOpenChange={setAdding} />
      ) : null}
    </div>
  )
}
