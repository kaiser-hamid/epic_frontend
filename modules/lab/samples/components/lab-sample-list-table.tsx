"use client"

import { PrinterIcon } from "lucide-react"
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { DateTime } from "@/components/date-time"
import { DateFilter, ScanFilter } from "@/components/list-filters"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { todayIsoDate } from "@/lib/format"
import { LabSampleStatus } from "@/modules/lab/enums"
import { LabPermission } from "@/modules/lab/permissions"
import { useLabLabelPrinter } from "@/modules/lab/samples/components/lab-label-printer"
import { examsSummary, tubeLabel } from "@/modules/lab/samples/format"
import { useLabSamples } from "@/modules/lab/samples/queries"
import {
  labSampleSortableColumns,
  type LabSampleRow,
} from "@/modules/lab/samples/types"
import { genderLabels } from "@/modules/shared/patient/enums"
import { useCan } from "@/modules/shared/rbac/use-can"

const ALL = "all"
const urgencies = ["urgent"] as const

const helper = dataTableColumnHelper<LabSampleRow>()

const sharedColumns = [
  helper.accessor("lab_no", {
    header: "Lab No",
    cell: ({ row }) => (
      <span className="flex flex-wrap items-center gap-2 font-medium tabular-nums">
        {row.original.lab_no}
        {row.original.is_urgent ? (
          <Badge variant="destructive">Urgent</Badge>
        ) : null}
      </span>
    ),
  }),
  helper.display({
    id: "invoice_no",
    header: "Invoice no",
    cell: ({ row }) => row.original.invoice_no ?? "—",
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
        <div className="flex flex-col">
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
  helper.display({
    id: "department",
    header: "Department",
    cell: ({ row }) => row.original.department.name,
  }),
  helper.display({
    id: "sequence",
    header: "Seq.",
    cell: ({ row }) => (
      <span className="tabular-nums">{row.original.sequence}</span>
    ),
  }),
  helper.display({
    id: "tube",
    header: "Container",
    cell: ({ row }) => tubeLabel(row.original),
  }),
  helper.display({
    id: "exams",
    header: "Exams",
    cell: ({ row }) => (
      <span className="block max-w-56 truncate">
        {examsSummary(row.original)}
      </span>
    ),
  }),
]

const pendingColumns = helper.columns([
  ...sharedColumns,
  helper.accessor("created_at", {
    header: "Billed at",
    cell: (info) => <DateTime value={info.getValue()} />,
  }),
])

const collectedColumns = helper.columns([
  ...sharedColumns,
  helper.accessor("collected_at", {
    header: "Collected at",
    cell: (info) => <DateTime value={info.getValue()} />,
  }),
  helper.display({
    id: "collected_by",
    header: "Collected by",
    cell: ({ row }) => row.original.collected_by?.name ?? "—",
  }),
  helper.display({
    id: "label",
    header: () => <span className="sr-only">Label</span>,
    cell: ({ row }) => <ReprintLabelButton sample={row.original} />,
  }),
])

/**
 * Tabs 2 and 3: the branch's uncollected tubes (oldest first, every date unless filtered) or its
 * collected ones (collected today by default, newest first). A Lab No or invoice no scan is exact
 * and searches every date. An uncollected row opens its bill on the Collection tab.
 */
export function LabSampleListTable({
  status,
  onOpenInvoice,
}: {
  status: typeof LabSampleStatus.NotCollected | typeof LabSampleStatus.Collected
  onOpenInvoice?: (invoiceNo: string) => void
}) {
  const isPending = status === LabSampleStatus.NotCollected
  const prefix = `${status}_`
  const today = todayIsoDate()
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams({
    defaultSort: isPending ? "created_at" : "-collected_at",
    prefix,
  })
  const [filters, setFilters] = useQueryStates(
    {
      lab_no: parseAsString,
      invoice_no: parseAsString,
      urgency: parseAsStringLiteral(urgencies),
      from: isPending ? parseAsString : parseAsString.withDefault(today),
      to: isPending ? parseAsString : parseAsString.withDefault(today),
    },
    { history: "replace", urlKeys: urlKeys(prefix) }
  )
  const isScan = Boolean(filters.lab_no || filters.invoice_no)
  const from = isScan ? null : filters.from
  const to = isScan ? null : filters.to

  const query = useLabSamples({
    filter: {
      status,
      lab_no: filters.lab_no,
      invoice_no: filters.invoice_no,
      urgent: filters.urgency === "urgent" ? true : null,
      ...(isPending
        ? { billed_from: from, billed_to: to }
        : { collected_from: from, collected_to: to }),
    },
    sort,
    page,
    per_page: perPage,
  })

  function update(next: Parameters<typeof setFilters>[0]) {
    setFilters(next)
    resetPage()
  }

  const dateLabel = isPending ? "Billed" : "Collected"

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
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
        <Field className="w-36">
          <FieldLabel htmlFor={`${prefix}filter_urgency`}>Delivery</FieldLabel>
          <Select
            value={filters.urgency ?? ALL}
            onValueChange={(value) =>
              update({ urgency: value === "urgent" ? "urgent" : null })
            }
          >
            <SelectTrigger id={`${prefix}filter_urgency`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All</SelectItem>
              <SelectItem value="urgent">Urgent only</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <DateFilter
          id={`${prefix}filter_from`}
          label={`${dateLabel} from`}
          value={filters.from ?? ""}
          clearable={isPending}
          disabled={isScan}
          onCommit={(value) => update({ from: value || null })}
        />
        <DateFilter
          id={`${prefix}filter_to`}
          label={`${dateLabel} to`}
          value={filters.to ?? ""}
          clearable={isPending}
          disabled={isScan}
          onCommit={(value) => update({ to: value || null })}
        />
      </div>
      {isScan ? (
        <p className="-mt-2 text-xs text-muted-foreground">
          Lab No and invoice no searches cover all dates.
        </p>
      ) : null}

      <DataTable
        columns={isPending ? pendingColumns : collectedColumns}
        data={query.data?.data}
        meta={query.data?.meta}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        sort={sort}
        onSortChange={setSort}
        sortableColumns={labSampleSortableColumns}
        onPageChange={setPage}
        onRowClick={
          isPending && onOpenInvoice
            ? (row) => {
                if (row.invoice_no) {
                  onOpenInvoice(row.invoice_no)
                }
              }
            : undefined
        }
        getRowId={(row) => String(row.id)}
        emptyTitle={isPending ? "No tubes to collect" : "No collected tubes"}
        emptyDescription={
          isPending ? "Every billed tube has been collected." : undefined
        }
      />
    </div>
  )
}

/** Each tab keeps its own filters in the URL (`not_collected_lab_no`, `collected_from`…). */
function urlKeys(prefix: string) {
  return {
    lab_no: `${prefix}lab_no`,
    invoice_no: `${prefix}invoice_no`,
    urgency: `${prefix}urgency`,
    from: `${prefix}from`,
    to: `${prefix}to`,
  }
}

function ReprintLabelButton({ sample }: { sample: LabSampleRow }) {
  const canPrint = useCan(LabPermission.SampleLabelPrint)
  const { print, isPrinting } = useLabLabelPrinter()

  if (!canPrint) {
    return null
  }

  return (
    <Button
      variant="outline"
      size="xs"
      disabled={isPrinting}
      // The list has no print count: the server answers REPRINT_REASON_REQUIRED when needed.
      onClick={() =>
        print({
          orderId: sample.order_id,
          sampleIds: [sample.id],
          isReprint: false,
        })
      }
      aria-label={`Print label ${sample.lab_no}`}
    >
      <PrinterIcon data-icon="inline-start" />
      Label
    </Button>
  )
}
