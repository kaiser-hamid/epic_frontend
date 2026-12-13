"use client"

import Link from "next/link"
import { parseAsStringLiteral, useQueryState } from "nuqs"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { DateTime } from "@/components/date-time"
import { Money } from "@/components/money"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { RefundListFilter } from "@/modules/shared/billing/invoices/api"
import { useRefunds } from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"

const statuses = [
  "due",
  "refunded",
] as const satisfies readonly RefundListFilter[]

const statusLabels: Record<RefundListFilter, string> = {
  due: "Refund due",
  refunded: "Refunded",
}

const helper = dataTableColumnHelper<Invoice>()

function columns(canRefund: boolean) {
  return helper.columns([
    helper.accessor("invoice_no", {
      header: "Invoice no",
      cell: ({ row }) => (
        <Link
          href={`/billing/invoices/${row.original.id}`}
          className="underline-offset-4 hover:underline"
        >
          {row.original.invoice_no}
        </Link>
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
          <div className="flex flex-col">
            <span>{patient.name}</span>
            <span className="text-xs text-muted-foreground">
              {[patient.patient_no, patient.phone].filter(Boolean).join(" · ")}
            </span>
          </div>
        )
      },
    }),
    helper.display({
      id: "cancelled",
      header: "Cancelled",
      cell: ({ row }) => {
        const cancellation = row.original.cancellation
        if (!cancellation) {
          return "—"
        }
        return (
          <div className="flex flex-col">
            <DateTime value={cancellation.cancelled_at} />
            <span className="max-w-56 text-xs text-muted-foreground">
              {cancellation.cancelled_by
                ? `${cancellation.cancelled_by.name}: `
                : ""}
              {cancellation.reason}
            </span>
          </div>
        )
      },
    }),
    helper.accessor("amount", {
      header: () => <span className="block text-right">Payable</span>,
      cell: (info) => (
        <Money paisa={info.getValue()} className="block text-right" />
      ),
    }),
    helper.display({
      id: "refunded",
      header: () => <span className="block text-right">Refunded</span>,
      cell: ({ row }) => (
        <Money
          paisa={row.original.refunded_amount ?? 0}
          className="block text-right"
        />
      ),
    }),
    helper.accessor("refund_due_amount", {
      header: () => <span className="block text-right">Refund due</span>,
      cell: (info) => (
        <Money
          paisa={info.getValue()}
          className="block text-right font-semibold"
        />
      ),
    }),
    helper.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) =>
        canRefund && row.original.refund_due_amount > 0 ? (
          <Button asChild size="sm" variant="outline">
            <Link
              href={`/billing/refund-only?invoice_no=${encodeURIComponent(row.original.invoice_no)}`}
            >
              Refund
            </Link>
          </Button>
        ) : null,
    }),
  ])
}

/**
 * Billing > Refunded list: this branch's bills owing money back (Refund due, first) or refunded,
 * latest cancel first. Each tab has its own permission (`sh.billing.refund.due.view`,
 * `sh.billing.refund.done.view`); only the allowed ones show, the first opening by default. A row
 * still owing money offers Refund, which opens it in Refund Only, to staff who may refund.
 */
export function RefundTable() {
  const canRefund = useCan(SharedPermission.BillingRefund)
  const canSeeDue = useCan(SharedPermission.BillingRefundDueView)
  const canSeeDone = useCan(SharedPermission.BillingRefundDoneView)
  const allowed = statuses.filter((value) =>
    value === "due" ? canSeeDue : canSeeDone
  )
  const { page, perPage, setPage, resetPage } = useListParams()
  const [requested, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(statuses).withOptions({ history: "replace" })
  )
  // A tab the user may not see (an old link) falls back to the first allowed one.
  const status =
    requested !== null && allowed.includes(requested)
      ? requested
      : (allowed[0] ?? "due")
  const query = useRefunds({ filter: { status }, page, per_page: perPage })

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        value={status}
        onValueChange={(next) => {
          void setStatus(next as RefundListFilter)
          resetPage()
        }}
      >
        <TabsList>
          {allowed.map((value) => (
            <TabsTrigger key={value} value={value}>
              {statusLabels[value]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <DataTable
        columns={columns(canRefund)}
        data={query.data?.data}
        meta={query.data?.meta}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle={status === "due" ? "Nothing to refund" : "No refunds"}
        emptyDescription={
          status === "due"
            ? "No invoice in this branch owes the patient money back."
            : undefined
        }
      />
    </div>
  )
}
