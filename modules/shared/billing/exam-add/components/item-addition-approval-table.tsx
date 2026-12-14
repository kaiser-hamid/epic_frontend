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
import {
  DiscountApprovalStatus,
  discountApprovalStatusLabels,
} from "@/modules/shared/billing/enums"
import { useItemAdditionApprovals } from "@/modules/shared/billing/exam-add/queries"
import type { ItemAdditionApproval } from "@/modules/shared/billing/exam-add/types"
import { DiscountApprovalBadge } from "@/modules/shared/billing/invoices/components/discount-approval-badge"
import { InvoiceCustomerCopyLink } from "@/modules/shared/billing/invoices/components/invoice-print-actions"
import type { DiscountApprovalFilter } from "@/modules/shared/billing/invoices/types"

const statuses = [
  DiscountApprovalStatus.Pending,
  DiscountApprovalStatus.Approved,
  DiscountApprovalStatus.Rejected,
] as const satisfies readonly DiscountApprovalFilter[]

const helper = dataTableColumnHelper<ItemAdditionApproval>()

const columns = helper.columns([
  helper.display({
    id: "invoice_no",
    header: "Invoice no",
    cell: ({ row }) => (
      <InvoiceCustomerCopyLink
        invoiceId={row.original.invoice.id}
        invoiceNo={row.original.invoice.invoice_no}
      />
    ),
  }),
  helper.display({
    id: "patient",
    header: "Patient",
    cell: ({ row }) => {
      const patient = row.original.invoice.patient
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
    id: "items",
    header: "Exams added",
    cell: ({ row }) => (
      <div className="flex flex-col">
        {row.original.items.map((item) => (
          <span key={item.id} className="text-xs">
            <span className="font-medium">{item.code}</span> {item.name} ·{" "}
            <Money paisa={item.amount} />
            {item.discount_amount > 0 ? (
              <>
                {" "}
                (− <Money paisa={item.discount_amount} />)
              </>
            ) : null}
          </span>
        ))}
        {row.original.invoice.discount_name ? (
          <span className="text-xs text-muted-foreground">
            {row.original.invoice.discount_name}
          </span>
        ) : null}
      </div>
    ),
  }),
  helper.display({
    id: "requested",
    header: () => <span className="block text-right">Requested</span>,
    cell: ({ row }) => (
      <Money
        paisa={row.original.requested_amount ?? 0}
        className="block text-right"
      />
    ),
  }),
  helper.display({
    id: "decision",
    header: "Decision",
    cell: ({ row }) => {
      const approval = row.original
      return (
        <div className="flex flex-col gap-1">
          <DiscountApprovalBadge status={approval.status} />
          {approval.approved_amount !== null &&
          approval.approved_amount !== approval.requested_amount ? (
            <span className="text-xs">
              <Money paisa={approval.approved_amount} /> approved
            </span>
          ) : null}
          {approval.decided_at ? (
            <span className="text-xs text-muted-foreground">
              {approval.decided_by ? `${approval.decided_by.name}, ` : ""}
              <DateTime value={approval.decided_at} />
            </span>
          ) : null}
          {approval.decision_remark ? (
            <span className="max-w-56 text-xs text-muted-foreground">
              {approval.decision_remark}
            </span>
          ) : null}
        </div>
      )
    },
  }),
  helper.display({
    id: "added",
    header: "Added",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <DateTime value={row.original.created_at} />
        {row.original.created_by ? (
          <span className="text-xs text-muted-foreground">
            {row.original.created_by.name}
          </span>
        ) : null}
        {row.original.reason ? (
          <span className="max-w-56 text-xs text-muted-foreground">
            {row.original.reason}
          </span>
        ) : null}
      </div>
    ),
  }),
  helper.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) =>
      row.original.status === DiscountApprovalStatus.Pending ? (
        <Button asChild size="sm" variant="outline">
          <Link
            href={`/billing/post-order-discount?invoice_no=${encodeURIComponent(row.original.invoice.invoice_no)}`}
          >
            Make Discount
          </Link>
        </Button>
      ) : null,
  }),
])

/**
 * The cash in-charge's Exam Add approvals: this branch's Exam Adds whose new exams' discount
 * needs approval (General Patient's rates on a bill whose own policy needs approval), by status
 * (Pending first), newest first. A pending row's Make Discount opens the bill in Post Order
 * Discount, where saving an extra discount (0 for none) approves it.
 */
export function ItemAdditionApprovalTable() {
  const { page, perPage, setPage, resetPage } = useListParams()
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(statuses)
      .withDefault(DiscountApprovalStatus.Pending)
      .withOptions({ history: "replace" })
  )

  const query = useItemAdditionApprovals({
    filter: { status },
    page,
    per_page: perPage,
  })

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        value={status}
        onValueChange={(next) => {
          void setStatus(next as DiscountApprovalFilter)
          resetPage()
        }}
      >
        <TabsList>
          {statuses.map((value) => (
            <TabsTrigger key={value} value={value}>
              {value === DiscountApprovalStatus.Pending
                ? "Pending"
                : discountApprovalStatusLabels[value]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <DataTable
        columns={columns}
        data={query.data?.data}
        meta={query.data?.meta}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle={
          status === DiscountApprovalStatus.Pending
            ? "Nothing to approve"
            : "No exam additions"
        }
        emptyDescription={
          status === DiscountApprovalStatus.Pending
            ? "No exam added in this branch is waiting for your approval."
            : undefined
        }
      />
    </div>
  )
}
