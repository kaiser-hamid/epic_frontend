"use client"

import { CheckCircle2Icon, ClockIcon, XCircleIcon } from "lucide-react"

import { DateTime } from "@/components/date-time"
import { formatDeliveryTime } from "@/lib/format"
import {
  DetailCardSkeleton,
  PageHeaderSkeleton,
} from "@/components/detail-skeleton"
import { Money } from "@/components/money"
import { PageHeader } from "@/components/page-header"
import { QueryError } from "@/components/query-error"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"
import {
  BillingStatus,
  billingStatusLabels,
  DiscountApprovalStatus,
  discountApprovalLabels,
  BillingPaymentKind,
  InvoiceAction,
  PaymentStatus,
} from "@/modules/shared/billing/enums"
import { DiscountApprovalBadge } from "@/modules/shared/billing/invoices/components/discount-approval-badge"
import {
  CancelledLineBadge,
  cancelledLineClass,
} from "@/modules/shared/billing/invoices/components/cancelled-line-badge"
import { InvoiceCancelButton } from "@/modules/shared/billing/invoices/components/invoice-cancel-button"
import { InvoiceChangeHistory } from "@/modules/shared/billing/invoices/components/invoice-change-history"
import { InvoicePaymentHistory } from "@/modules/shared/billing/invoices/components/invoice-payment-history"
import { InvoicePrintButtons } from "@/modules/shared/billing/invoices/components/invoice-print-actions"
import { PaymentMethodBadge } from "@/modules/shared/billing/invoices/components/payment-method-badge"
import { PaymentStatusBadge } from "@/modules/shared/billing/invoices/components/payment-status-badge"
import { useInvoice } from "@/modules/shared/billing/invoices/queries"
import type {
  Invoice,
  InvoiceDiscount,
} from "@/modules/shared/billing/invoices/types"
import { useBreadcrumbLabel } from "@/modules/shared/layout/breadcrumbs"
import { genderLabels } from "@/modules/shared/patient/enums"
import { formatPatientAge } from "@/modules/shared/patient/format"
import { testTypeLabels } from "@/modules/shared/test-catalog/enums"

/** A saved invoice, read-only (no edit yet), with its cancel, preview and print actions. */
export function InvoiceDetail({ invoiceId }: { invoiceId: number }) {
  const query = useInvoice(invoiceId)
  useBreadcrumbLabel(String(invoiceId), query.data?.invoice_no)

  if (query.isPending) {
    return <InvoiceDetailSkeleton />
  }
  if (query.isError) {
    return <QueryError error={query.error} onRetry={() => query.refetch()} />
  }

  const record = query.data
  const { patient, referral, discount } = record
  // An Other Payment names its provider and transaction id on the bill's first payment.
  const initialPayment = record.payments?.find(
    (payment) => payment.kind === BillingPaymentKind.Initial
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            Invoice {record.invoice_no}
            {(record.test_types ?? []).map((testType) => (
              <Badge key={testType} variant="secondary">
                {testTypeLabels[testType]}
              </Badge>
            ))}
            {record.status === BillingStatus.Cancelled ? (
              <Badge variant="destructive">
                {billingStatusLabels.cancelled}
              </Badge>
            ) : null}
          </span>
        }
        description={
          <>
            Invoiced <DateTime value={record.billed_at} />
            {record.created_by ? ` by ${record.created_by.name}` : ""}
          </>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <InvoiceCancelButton invoice={record} />
            <InvoicePrintButtons
              invoiceId={record.id}
              invoiceNo={record.invoice_no}
              printable={record.allowed_actions.includes(InvoiceAction.Print)}
              hasPrescription={(record.document_urls?.length ?? 0) > 0}
            />
          </div>
        }
      />

      {discount &&
      discount.approval_status !== DiscountApprovalStatus.NotRequired ? (
        <DiscountApprovalAlert invoice={record} discount={discount} />
      ) : null}

      {record.cancellation ? (
        <Alert variant="destructive">
          <XCircleIcon />
          <AlertTitle>
            Cancelled <DateTime value={record.cancellation.cancelled_at} />
            {record.cancellation.cancelled_by
              ? ` by ${record.cancellation.cancelled_by.name}`
              : ""}
          </AlertTitle>
          <AlertDescription>{record.cancellation.reason}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Patient</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <Detail label="Patient no" value={patient?.patient_no} />
              <Detail label="Name" value={patient?.name} />
              <Detail
                label="Age"
                value={patient ? formatPatientAge(patient) : null}
              />
              <Detail
                label="Gender"
                value={patient?.gender ? genderLabels[patient.gender] : null}
              />
              <Detail label="Phone" value={patient?.phone} />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoice</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <Detail label="Patient type" value={record.patient_type.label} />
              {record.corporate_checkup ? (
                <Detail
                  label="Corporate"
                  value={record.corporate_checkup.corporate_name}
                />
              ) : null}
              {record.health_package ? (
                <Detail
                  label="Health package"
                  value={record.health_package.name}
                />
              ) : null}
              {record.hn_card_no ? (
                <Detail label="Card number" value={record.hn_card_no} />
              ) : null}
              <Detail
                label="Discount"
                value={
                  discount ? (
                    <span className="flex flex-wrap items-center gap-2">
                      {discount.name}
                      {discount.custom_percent !== null
                        ? ` (${discount.custom_percent}%)`
                        : ""}
                      {discount.approval_status !==
                      DiscountApprovalStatus.NotRequired ? (
                        <DiscountApprovalBadge
                          status={discount.approval_status}
                        />
                      ) : null}
                    </span>
                  ) : (
                    "No discount"
                  )
                }
              />
              {discount?.reference ? (
                <Detail
                  label={discount.reference.code_label}
                  value={`${discount.reference.code} · ${discount.reference.name}`}
                />
              ) : null}
              <Detail
                label="Referred by"
                value={
                  referral?.is_self_referral ? "Self" : referral?.doctor?.name
                }
              />
              <Detail
                label="Delivery"
                value={
                  record.delivery_at ? (
                    <time dateTime={record.delivery_at}>
                      {formatDeliveryTime(record.delivery_at)}
                    </time>
                  ) : null
                }
              />
              <Detail
                label="Payment method"
                value={<PaymentMethodBadge method={record.payment_method} />}
              />
              <Detail
                label="Payment"
                value={
                  <span className="flex items-center gap-2">
                    <PaymentStatusBadge status={record.payment_status} />
                    {record.due_amount > 0 ? (
                      <>
                        <Money paisa={record.due_amount} />
                        {record.payment_status === PaymentStatus.Due
                          ? null
                          : " due"}
                      </>
                    ) : null}
                  </span>
                }
              />
              {initialPayment?.provider_label ? (
                <Detail
                  label="Provider"
                  value={initialPayment.provider_label}
                />
              ) : null}
              {initialPayment?.transaction_id ? (
                <Detail label="Trx ID" value={initialPayment.transaction_id} />
              ) : null}
              <Detail label="Remarks" value={record.remarks} />
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tests</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">Sl</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Test</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Rate</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Discount</TableHead>
                <TableHead className="text-right">Net</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(record.items ?? []).map((item, index) => (
                <TableRow key={item.id} className={cancelledLineClass(item)}>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {index + 1}
                  </TableCell>
                  <TableCell>{item.code}</TableCell>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-2">
                      {item.name}
                      <CancelledLineBadge item={item} />
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {item.quantity}
                  </TableCell>
                  <TableCell className="text-right">
                    <Money paisa={item.rate} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Money paisa={item.amount} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Money paisa={item.discount_amount} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Money paisa={item.net_amount} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TotalRow label="Subtotal" paisa={record.subtotal_amount} />
              <TotalRow
                label="Discount"
                paisa={record.discount_amount}
                negative
              />

              <TotalRow label="Payable" paisa={record.amount} strong />
              <TotalRow label="Paid" paisa={record.paid_amount} />
              <TotalRow label="Due" paisa={record.due_amount} strong />
            </TableFooter>
          </Table>
        </CardContent>
      </Card>

      <InvoicePaymentHistory invoice={record} reprint />
      <InvoiceChangeHistory
        changes={record.changes ?? []}
        invoice={record}
        reprint
      />
    </div>
  )
}

const patientLabels = ["Patient no", "Name", "Age", "Gender", "Phone"]
const invoiceLabels = [
  "Patient type",
  "Discount",
  "Referred by",
  "Remark",
  "Delivery",
  "Payment",
]
const totalLabels = ["Subtotal", "Discount", "Payable", "Paid", "Due"]
const amountHeads = ["Qty", "Rate", "Amount", "Discount", "Net"]

/** Same frame as the loaded invoice: static labels and headings, placeholders for the values. */
function InvoiceDetailSkeleton() {
  return (
    <div
      className="flex flex-col gap-6"
      aria-busy="true"
      aria-label="Loading invoice"
    >
      <PageHeaderSkeleton actions={["w-24", "w-20"]} />

      <div className="grid gap-6 lg:grid-cols-2">
        <DetailCardSkeleton title="Patient" labels={patientLabels} />
        <DetailCardSkeleton title="Invoice" labels={invoiceLabels} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tests</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">Sl</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Test</TableHead>
                {amountHeads.map((head) => (
                  <TableHead key={head} className="text-right">
                    {head}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1].map((row) => (
                <TableRow key={row}>
                  <TableCell>
                    <Skeleton className="h-4 w-4" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-20" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-32" />
                  </TableCell>
                  {amountHeads.map((head) => (
                    <TableCell key={head}>
                      <Skeleton
                        className={cn(
                          "ml-auto h-4",
                          head === "Qty" ? "w-4" : "w-16"
                        )}
                      />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              {totalLabels.map((label) => (
                <TableRow key={label}>
                  <TableCell colSpan={7} className="text-right">
                    {label}
                  </TableCell>
                  <TableCell>
                    <Skeleton className="ml-auto h-4 w-16" />
                  </TableCell>
                </TableRow>
              ))}
            </TableFooter>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

function TotalRow({
  label,
  paisa,
  negative = false,
  strong = false,
}: {
  label: string
  paisa: number
  negative?: boolean
  strong?: boolean
}) {
  return (
    <TableRow className={strong ? "font-semibold" : undefined}>
      <TableCell colSpan={7} className="text-right">
        {label}
      </TableCell>
      <TableCell className="text-right">
        {negative ? "− " : ""}
        <Money paisa={paisa} />
      </TableCell>
    </TableRow>
  )
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd>
        {value === null || value === undefined || value === "" ? "—" : value}
      </dd>
    </>
  )
}

/**
 * Where a discount needing approval stands: pending (the bill is saved with it, the in-charge
 * decides), or approved / rejected with who decided, when, the amount and the remark.
 */
function DiscountApprovalAlert({
  invoice,
  discount,
}: {
  invoice: Invoice
  discount: InvoiceDiscount
}) {
  const approval = discount.approval
    ? discountApprovalLabels[discount.approval]
    : discount.name
  const decided =
    discount.decided_at !== null ? (
      <>
        {" "}
        <DateTime value={discount.decided_at} />
        {discount.decided_by ? ` by ${discount.decided_by.name}` : ""}
      </>
    ) : null

  if (discount.approval_status === DiscountApprovalStatus.Pending) {
    return (
      <Alert className="border-warning/40">
        <ClockIcon className="text-warning" />
        <AlertTitle>Discount pending approval</AlertTitle>
        <AlertDescription>
          <span>
            <Money paisa={discount.requested_amount} /> ({approval}) waits for
            the cash in-charge. Until approved, the bill and its print show it
            as pending.
          </span>
        </AlertDescription>
      </Alert>
    )
  }

  if (discount.approval_status === DiscountApprovalStatus.Rejected) {
    return (
      <Alert variant="destructive">
        <XCircleIcon />
        <AlertTitle>Discount rejected{decided}</AlertTitle>
        <AlertDescription>
          <span>
            The <Money paisa={discount.requested_amount} /> discount was taken
            off; {invoice.due_amount > 0 ? "it is now due." : "nothing is due."}
          </span>
          {discount.decision_remark ? (
            <span>Remark: {discount.decision_remark}</span>
          ) : null}
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Alert>
      <CheckCircle2Icon />
      <AlertTitle>Discount approved{decided}</AlertTitle>
      <AlertDescription>
        <span>
          <Money paisa={discount.approved_amount ?? discount.amount} /> approved
          {discount.approved_amount !== null &&
          discount.approved_amount !== discount.requested_amount ? (
            <>
              {" "}
              (<Money paisa={discount.requested_amount} /> requested)
            </>
          ) : null}
          .
        </span>
        {discount.decision_remark ? (
          <span>Remark: {discount.decision_remark}</span>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}
