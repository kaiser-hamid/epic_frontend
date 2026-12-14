"use client"

import { parseAsStringLiteral, useQueryState } from "nuqs"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { DateTime } from "@/components/date-time"
import { Money } from "@/components/money"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DiscountApprovalStatus,
  discountApprovalLabels,
  discountApprovalStatusLabels,
} from "@/modules/shared/billing/enums"
import { DiscountApprovalBadge } from "@/modules/shared/billing/invoices/components/discount-approval-badge"
import { InvoiceDiscountDecisionButtons } from "@/modules/shared/billing/invoices/components/invoice-discount-decision"
import { InvoiceCustomerCopyLink } from "@/modules/shared/billing/invoices/components/invoice-print-actions"
import { useDiscountApprovals } from "@/modules/shared/billing/invoices/queries"
import type {
  DiscountApprovalFilter,
  Invoice,
} from "@/modules/shared/billing/invoices/types"

const statuses = [
  DiscountApprovalStatus.Pending,
  DiscountApprovalStatus.Approved,
  DiscountApprovalStatus.Rejected,
] as const satisfies readonly DiscountApprovalFilter[]

const helper = dataTableColumnHelper<Invoice>()

const columns = helper.columns([
  helper.accessor("invoice_no", {
    header: "Invoice no",
    cell: ({ row }) => (
      <InvoiceCustomerCopyLink
        invoiceId={row.original.id}
        invoiceNo={row.original.invoice_no}
      />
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
    id: "discount",
    header: "Discount",
    cell: ({ row }) => {
      const discount = row.original.discount
      if (!discount) {
        return "—"
      }
      return (
        <div className="flex flex-col">
          <span>
            {discount.approval
              ? discountApprovalLabels[discount.approval]
              : discount.name}
          </span>
          {discount.reference ? (
            <span className="text-xs text-muted-foreground">
              {discount.reference.code} · {discount.reference.name}
            </span>
          ) : null}
        </div>
      )
    },
  }),
  helper.display({
    id: "requested",
    header: () => <span className="block text-right">Requested</span>,
    cell: ({ row }) => {
      const discount = row.original.discount
      return discount ? (
        <span className="block text-right">
          <Money paisa={discount.requested_amount} />
          {discount.custom_percent !== null ? (
            <span className="ml-1 text-xs text-muted-foreground">
              ({discount.custom_percent}%)
            </span>
          ) : null}
        </span>
      ) : (
        "—"
      )
    },
  }),
  helper.accessor("subtotal_amount", {
    header: () => <span className="block text-right">Bill</span>,
    cell: (info) => (
      <Money paisa={info.getValue()} className="block text-right" />
    ),
  }),
  helper.accessor("paid_amount", {
    header: () => <span className="block text-right">Paid</span>,
    cell: (info) => (
      <Money paisa={info.getValue()} className="block text-right" />
    ),
  }),
  helper.display({
    id: "decision",
    header: "Decision",
    cell: ({ row }) => {
      const discount = row.original.discount
      if (!discount) {
        return "—"
      }
      return (
        <div className="flex flex-col gap-1">
          <DiscountApprovalBadge status={discount.approval_status} />
          {discount.approved_amount !== null &&
          discount.approved_amount !== discount.requested_amount ? (
            <span className="text-xs">
              <Money paisa={discount.approved_amount} /> approved
            </span>
          ) : null}
          {discount.decided_at ? (
            <span className="text-xs text-muted-foreground">
              {discount.decided_by ? `${discount.decided_by.name}, ` : ""}
              <DateTime value={discount.decided_at} />
            </span>
          ) : null}
          {discount.decision_remark ? (
            <span className="max-w-56 text-xs text-muted-foreground">
              {discount.decision_remark}
            </span>
          ) : null}
        </div>
      )
    },
  }),
  helper.display({
    id: "billed",
    header: "Billed",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <DateTime value={row.original.billed_at} />
        {row.original.created_by ? (
          <span className="text-xs text-muted-foreground">
            {row.original.created_by.name}
          </span>
        ) : null}
        {row.original.remarks ? (
          <span className="max-w-56 text-xs text-muted-foreground">
            {row.original.remarks}
          </span>
        ) : null}
      </div>
    ),
  }),
  helper.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => (
      <InvoiceDiscountDecisionButtons invoice={row.original} size="sm" />
    ),
  }),
])

/**
 * The cash in-charge's discount approvals: this branch's bills whose discount needs an approval the
 * user may decide, by status (Pending first), newest bill first. Pending rows offer Approve and
 * Reject; a decision moves the row to its tab.
 */
export function DiscountApprovalTable() {
  const { page, perPage, setPage, resetPage } = useListParams()
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(statuses)
      .withDefault(DiscountApprovalStatus.Pending)
      .withOptions({ history: "replace" })
  )

  const query = useDiscountApprovals({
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
            : "No discounts"
        }
        emptyDescription={
          status === DiscountApprovalStatus.Pending
            ? "No discount in this branch is waiting for your approval."
            : undefined
        }
      />
    </div>
  )
}
