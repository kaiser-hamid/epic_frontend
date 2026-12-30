"use client"

import { parseAsString, useQueryStates } from "nuqs"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { DateTime } from "@/components/date-time"
import { DateFilter, ScanFilter } from "@/components/list-filters"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { todayIsoDate } from "@/lib/format"
import { useCollectedInvoices } from "@/modules/lab/samples/queries"
import {
  collectedInvoiceSortableColumns,
  type CollectedInvoiceRow,
} from "@/modules/lab/samples/types"
import { genderLabels } from "@/modules/shared/patient/enums"

const helper = dataTableColumnHelper<CollectedInvoiceRow>()

const columns = helper.columns([
  helper.display({
    id: "invoice_no",
    header: "Invoice no",
    cell: ({ row }) => (
      <span className="font-medium">{row.original.invoice_no ?? "—"}</span>
    ),
  }),
  helper.display({
    id: "patient",
    header: "Patient",
    cell: ({ row }) => {
      const patient = row.original.patient
      if (!patient) {
        return "—"
      }
      return (
        <div className="flex flex-col whitespace-normal">
          <span>{patient.name}</span>
          <span className="text-xs text-muted-foreground">
            {[
              patient.age_label,
              patient.gender ? genderLabels[patient.gender] : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
      )
    },
  }),
  helper.accessor("collected_at", {
    header: "Collected at",
    cell: (info) => <DateTime value={info.getValue()} />,
  }),
])

const prefix = "collected_"

/**
 * The left card of the Collected tab: the invoices the signed-in user collected a tube of (today by
 * default, last collected first). A Lab No or invoice no scan is exact and searches every date. A
 * row opens its bill beside the list.
 */
export function CollectedInvoiceList({
  openInvoiceNo,
  onOpenInvoice,
}: {
  /** The bill open beside the list, highlighted in it. */
  openInvoiceNo: string | null
  onOpenInvoice: (invoiceNo: string) => void
}) {
  const today = todayIsoDate()
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams({
    defaultSort: "-collected_at",
    prefix,
  })
  const [filters, setFilters] = useQueryStates(
    {
      lab_no: parseAsString,
      invoice_no: parseAsString,
      from: parseAsString.withDefault(today),
      to: parseAsString.withDefault(today),
    },
    {
      history: "replace",
      urlKeys: {
        lab_no: `${prefix}lab_no`,
        invoice_no: `${prefix}invoice_no`,
        from: `${prefix}from`,
        to: `${prefix}to`,
      },
    }
  )
  const isScan = Boolean(filters.lab_no || filters.invoice_no)

  const query = useCollectedInvoices({
    filter: {
      lab_no: filters.lab_no,
      invoice_no: filters.invoice_no,
      collected_from: isScan ? null : filters.from,
      collected_to: isScan ? null : filters.to,
    },
    sort,
    page,
    per_page: perPage,
  })

  function update(next: Parameters<typeof setFilters>[0]) {
    setFilters(next)
    resetPage()
  }

  return (
    <Card
      size="sm"
      className="h-[calc(100svh-9rem)] min-h-80 min-w-0 lg:h-full lg:min-h-0"
    >
      <CardHeader>
        <CardTitle>My Collected Invoices</CardTitle>
      </CardHeader>
      <CardContent className="flex density-compact min-h-0 flex-1 flex-col gap-3 max-[1799px]:**:data-[slot=table]:text-xs">
        {/* One line at any width: a narrow card drops the fields' icons (a date still opens on click). */}
        <div className="@container">
          <div className="grid grid-cols-[1fr_1fr_5.5rem_5.5rem] items-end gap-2 *:w-full @max-md:**:data-[slot=input-group-addon]:hidden @md:grid-cols-4 @max-md:**:[input]:px-1.5 @max-md:**:[input]:text-xs">
            <ScanFilter
              id={`${prefix}filter_lab_no`}
              label="Lab No"
              value={filters.lab_no}
              onCommit={(labNo) => update({ lab_no: labNo })}
            />
            <ScanFilter
              id={`${prefix}filter_invoice_no`}
              label="Invoice no"
              value={filters.invoice_no}
              onCommit={(invoiceNo) => update({ invoice_no: invoiceNo })}
            />
            <DateFilter
              id={`${prefix}filter_from`}
              label="From"
              value={filters.from}
              disabled={isScan}
              onCommit={(value) => update({ from: value || null })}
            />
            <DateFilter
              id={`${prefix}filter_to`}
              label="To"
              value={filters.to}
              disabled={isScan}
              onCommit={(value) => update({ to: value || null })}
            />
          </div>
        </div>
        {isScan ? (
          <p className="-mt-2 text-xs text-muted-foreground">
            Lab No and invoice no searches cover all dates.
          </p>
        ) : null}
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
          sortableColumns={collectedInvoiceSortableColumns}
          onPageChange={setPage}
          onRowClick={(row) => {
            if (row.invoice_no) {
              onOpenInvoice(row.invoice_no)
            }
          }}
          isRowSelected={(row) =>
            openInvoiceNo !== null && row.invoice_no === openInvoiceNo
          }
          fill
          getRowId={(row) => String(row.order_id)}
          emptyTitle="No collected invoices"
          emptyDescription="Only invoices you collected a tube of are listed. Scan any other one in the Work list to print its labels."
        />
      </CardContent>
    </Card>
  )
}
