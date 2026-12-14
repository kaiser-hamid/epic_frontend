"use client"

import { parseAsStringLiteral, useQueryState } from "nuqs"
import type { ReactNode } from "react"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { DateTime } from "@/components/date-time"
import { Money } from "@/components/money"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DiscountApprovalStatus,
  DiscountApprovalType,
  discountApprovalLabels,
  discountApprovalStatusLabels,
} from "@/modules/shared/billing/enums"
import { ItemAdditionDecisionButtons } from "@/modules/shared/billing/exam-add/components/item-addition-decision"
import { DiscountApprovalBadge } from "@/modules/shared/billing/invoices/components/discount-approval-badge"
import { InvoiceDiscountDecisionButtons } from "@/modules/shared/billing/invoices/components/invoice-discount-decision"
import { InvoiceCustomerCopyLink } from "@/modules/shared/billing/invoices/components/invoice-print-actions"
import { useDiscountApprovals } from "@/modules/shared/billing/invoices/queries"
import type {
  DiscountApprovalFilter,
  DiscountApprovalRow,
} from "@/modules/shared/billing/invoices/types"

const statuses = [
  DiscountApprovalStatus.Pending,
  DiscountApprovalStatus.Approved,
  DiscountApprovalStatus.Rejected,
] as const satisfies readonly DiscountApprovalFilter[]

const typeVariants = {
  [DiscountApprovalType.InvoiceDiscount]: "info",
  [DiscountApprovalType.ExamAdd]: "secondary",
} as const satisfies Record<DiscountApprovalType, string>

type Person = { id: number; name: string } | null

/** What every row shows, whichever kind it is. */
type ApprovalView = {
  invoiceId: number
  invoiceNo: string
  patient: { name: string; patient_no: string; phone: string | null } | null
  status: DiscountApprovalStatus
  requested: number
  requestedPercent: number | null
  approved: number | null
  /** What the discount is taken off: the bill's lines, or the exams added. */
  amount: number
  paid: number
  decidedBy: Person
  decidedAt: string | null
  decisionRemark: string | null
  requestedAt: string
  requestedBy: Person
  note: string | null
}

function view(row: DiscountApprovalRow): ApprovalView {
  if (row.type === DiscountApprovalType.InvoiceDiscount) {
    const invoice = row.invoice
    const discount = invoice.discount
    return {
      invoiceId: invoice.id,
      invoiceNo: invoice.invoice_no,
      patient: invoice.patient ?? null,
      status: discount?.approval_status ?? DiscountApprovalStatus.Pending,
      requested: discount?.requested_amount ?? 0,
      requestedPercent: discount?.custom_percent ?? null,
      approved: discount?.approved_amount ?? null,
      amount: invoice.subtotal_amount,
      paid: invoice.paid_amount,
      decidedBy: discount?.decided_by ?? null,
      decidedAt: discount?.decided_at ?? null,
      decisionRemark: discount?.decision_remark ?? null,
      requestedAt: invoice.billed_at,
      requestedBy: invoice.created_by ?? null,
      note: invoice.remarks,
    }
  }

  const add = row.exam_add
  return {
    invoiceId: add.invoice.id,
    invoiceNo: add.invoice.invoice_no,
    patient: add.invoice.patient,
    status: add.status,
    requested: add.requested_amount ?? 0,
    requestedPercent: null,
    approved: add.approved_amount,
    amount: add.items.reduce((sum, item) => sum + item.amount, 0),
    paid: add.invoice.paid_amount,
    decidedBy: add.decided_by,
    decidedAt: add.decided_at,
    decisionRemark: add.decision_remark,
    requestedAt: add.created_at,
    requestedBy: add.created_by,
    note: add.reason,
  }
}

/** The policy and its beneficiary for a bill discount; the exams added and their policy for an Exam Add. */
function DiscountCell({ row }: { row: DiscountApprovalRow }): ReactNode {
  if (row.type === DiscountApprovalType.ExamAdd) {
    const add = row.exam_add
    return (
      <div className="flex flex-col">
        {add.items.map((item) => (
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
        {add.invoice.discount_name ? (
          <span className="text-xs text-muted-foreground">
            {add.invoice.discount_name}
          </span>
        ) : null}
      </div>
    )
  }

  const discount = row.invoice.discount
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
}

const helper = dataTableColumnHelper<DiscountApprovalRow>()

const columns = helper.columns([
  helper.display({
    id: "type",
    header: "Type",
    cell: ({ row }) => (
      <Badge variant={typeVariants[row.original.type]}>
        {row.original.type_label}
      </Badge>
    ),
  }),
  helper.display({
    id: "invoice_no",
    header: "Invoice no",
    cell: ({ row }) => {
      const approval = view(row.original)
      return (
        <InvoiceCustomerCopyLink
          invoiceId={approval.invoiceId}
          invoiceNo={approval.invoiceNo}
        />
      )
    },
  }),
  helper.display({
    id: "patient",
    header: "Patient",
    cell: ({ row }) => {
      const patient = view(row.original).patient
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
    cell: ({ row }) => <DiscountCell row={row.original} />,
  }),
  helper.display({
    id: "requested",
    header: () => <span className="block text-right">Requested</span>,
    cell: ({ row }) => {
      const approval = view(row.original)
      return (
        <span className="block text-right">
          <Money paisa={approval.requested} />
          {approval.requestedPercent !== null ? (
            <span className="ml-1 text-xs text-muted-foreground">
              ({approval.requestedPercent}%)
            </span>
          ) : null}
        </span>
      )
    },
  }),
  helper.display({
    id: "amount",
    header: () => <span className="block text-right">Amount</span>,
    cell: ({ row }) => (
      <Money paisa={view(row.original).amount} className="block text-right" />
    ),
  }),
  helper.display({
    id: "paid",
    header: () => <span className="block text-right">Paid</span>,
    cell: ({ row }) => (
      <Money paisa={view(row.original).paid} className="block text-right" />
    ),
  }),
  helper.display({
    id: "decision",
    header: "Decision",
    cell: ({ row }) => {
      const approval = view(row.original)
      return (
        <div className="flex flex-col gap-1">
          <DiscountApprovalBadge status={approval.status} />
          {approval.approved !== null &&
          approval.approved !== approval.requested ? (
            <span className="text-xs">
              <Money paisa={approval.approved} /> approved
            </span>
          ) : null}
          {approval.decidedAt ? (
            <span className="text-xs text-muted-foreground">
              {approval.decidedBy ? `${approval.decidedBy.name}, ` : ""}
              <DateTime value={approval.decidedAt} />
            </span>
          ) : null}
          {approval.decisionRemark ? (
            <span className="max-w-56 text-xs text-muted-foreground">
              {approval.decisionRemark}
            </span>
          ) : null}
        </div>
      )
    },
  }),
  helper.display({
    id: "date",
    header: "Date",
    cell: ({ row }) => {
      const approval = view(row.original)
      return (
        <div className="flex flex-col">
          <DateTime value={approval.requestedAt} />
          {approval.requestedBy ? (
            <span className="text-xs text-muted-foreground">
              {approval.requestedBy.name}
            </span>
          ) : null}
          {approval.note ? (
            <span className="max-w-56 text-xs text-muted-foreground">
              {approval.note}
            </span>
          ) : null}
        </div>
      )
    },
  }),
  helper.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) =>
      row.original.type === DiscountApprovalType.InvoiceDiscount ? (
        <InvoiceDiscountDecisionButtons
          invoice={row.original.invoice}
          size="sm"
        />
      ) : (
        <ItemAdditionDecisionButtons
          approval={row.original.exam_add}
          size="sm"
        />
      ),
  }),
])

/**
 * The cash in-charge's Discount approvals: this branch's bill discounts and Exam Adds (the discount
 * on exams added to a bill whose policy needs approval) the user may decide, told apart by the Type
 * badge, by status (Pending first), newest first. Pending rows offer Approve and Reject; a decision
 * reprices the bill and moves the row to its tab.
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
        getRowId={(row) => row.key}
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
