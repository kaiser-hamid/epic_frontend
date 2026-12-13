"use client"

import { CheckIcon, XIcon } from "lucide-react"
import { parseAsStringLiteral, useQueryState } from "nuqs"
import { useState } from "react"
import { toast } from "sonner"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { DateTime } from "@/components/date-time"
import { Money } from "@/components/money"
import { ReasonDialog } from "@/components/reason-dialog"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ErrorCode, hasErrorCode } from "@/lib/api-error"
import { formatTaka } from "@/lib/format"
import {
  DiscountApprovalStatus,
  discountApprovalStatusLabels,
} from "@/modules/shared/billing/enums"
import {
  useApproveItemAddition,
  useItemAdditionApprovals,
  useRejectItemAddition,
} from "@/modules/shared/billing/exam-add/queries"
import type { ItemAdditionApproval } from "@/modules/shared/billing/exam-add/types"
import { DiscountApprovalBadge } from "@/modules/shared/billing/invoices/components/discount-approval-badge"
import { DiscountApproveDialog } from "@/modules/shared/billing/invoices/components/invoice-discount-decision"
import { InvoiceCustomerCopyLink } from "@/modules/shared/billing/invoices/components/invoice-print-actions"
import { invoiceErrorText } from "@/modules/shared/billing/invoices/error-messages"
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
        <DecisionButtons approval={row.original} />
      ) : null,
  }),
])

/** Approve (as requested, or another amount or %) and Reject (with a remark) for one Exam Add. */
function DecisionButtons({ approval }: { approval: ItemAdditionApproval }) {
  const [approving, setApproving] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const approve = useApproveItemAddition()
  const reject = useRejectItemAddition()
  const ids = { invoiceId: approval.invoice.id, changeId: approval.id }
  const invoiceNo = approval.invoice.invoice_no

  function onReject(remark: string) {
    reject.mutate(
      { ...ids, remark },
      {
        onSuccess: () => {
          setRejecting(false)
          toast.success(`Discount on the exams added to ${invoiceNo} rejected`)
        },
        onError: (error) => {
          if (hasErrorCode(error, ErrorCode.ValidationFailed)) {
            return
          }
          setRejecting(false)
          toast.error(invoiceErrorText(error))
        },
      }
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" size="sm" onClick={() => setApproving(true)}>
        <CheckIcon />
        Approve
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="text-destructive"
        onClick={() => {
          reject.reset()
          setRejecting(true)
        }}
      >
        <XIcon />
        Reject
      </Button>
      <DiscountApproveDialog
        open={approving}
        onOpenChange={setApproving}
        title={`Approve the discount on the exams added to ${invoiceNo}`}
        name={approval.invoice.discount_name}
        requested={approval.requested_amount ?? 0}
        maxAmount={approval.limits?.max_amount}
        onApprove={async (body) => {
          await approve.mutateAsync({ ...ids, ...body })
          toast.success(`Discount on the exams added to ${invoiceNo} approved`)
        }}
      />
      <ReasonDialog
        open={rejecting}
        onOpenChange={setRejecting}
        title={`Reject the discount on the exams added to ${invoiceNo}?`}
        description={`The ${formatTaka(approval.requested_amount ?? 0)} discount comes off the added exams and the patient owes it. This cannot be undone.`}
        label="Remark"
        confirmLabel="Reject"
        destructive
        maxLength={500}
        pending={reject.isPending}
        error={reject.error}
        onConfirm={onReject}
      />
    </div>
  )
}

/**
 * The cash in-charge's Exam Add approvals: this branch's Exam Adds whose new exams' discount
 * needs approval, by status (Pending first), newest first. A decision reprices the bill and moves
 * the row to its tab.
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
