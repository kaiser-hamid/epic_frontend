"use client"

import { DateTime } from "@/components/date-time"
import { Money } from "@/components/money"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import { BillingPaymentKind } from "@/modules/shared/billing/enums"
import { printInvoicePayment } from "@/modules/shared/billing/invoices/api"
import { PaymentMethodBadge } from "@/modules/shared/billing/invoices/components/payment-method-badge"
import { ReprintButton } from "@/modules/shared/billing/invoices/components/reprint-button"
import type {
  Invoice,
  InvoicePayment,
} from "@/modules/shared/billing/invoices/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"

/**
 * A bill's payment ledger, oldest first (Due Collection, Refund Only): every amount received, and
 * every refund paid back (shown negative), then what is payable, paid and due, plus what was
 * refunded and what is still to refund when there is any. `reprint` (the bill page) adds a Reprint
 * of each payment's receipt.
 */
export function InvoicePaymentHistory({
  invoice,
  reprint = false,
}: {
  invoice: Invoice
  reprint?: boolean
}) {
  const payments = invoice.payments ?? []
  const refunded = invoice.refunded_amount ?? 0

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment history</CardTitle>
      </CardHeader>
      <CardContent>
        {payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing has been paid on this invoice yet.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pay date</TableHead>
                <TableHead>Pay type</TableHead>
                <TableHead>Pay mode</TableHead>
                <TableHead>Collected by</TableHead>
                <TableHead>Remarks</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                {reprint ? (
                  <TableHead>
                    <span className="sr-only">Reprint</span>
                  </TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => (
                <PaymentRow
                  key={payment.id}
                  payment={payment}
                  invoice={reprint ? invoice : null}
                />
              ))}
            </TableBody>
            <TableFooter>
              <TotalRow
                label="Payable"
                paisa={invoice.amount}
                trailing={reprint}
              />
              <TotalRow
                label="Paid"
                paisa={invoice.paid_amount}
                trailing={reprint}
              />
              <TotalRow
                label="Due"
                paisa={invoice.due_amount}
                strong
                trailing={reprint}
              />
              {refunded > 0 ? (
                <TotalRow
                  label="Refunded"
                  paisa={refunded}
                  trailing={reprint}
                />
              ) : null}
              {invoice.refund_due_amount > 0 ? (
                <TotalRow
                  label="Refund due"
                  paisa={invoice.refund_due_amount}
                  strong
                  trailing={reprint}
                />
              ) : null}
            </TableFooter>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

function PaymentRow({
  payment,
  invoice,
}: {
  payment: InvoicePayment
  /** Set on the bill page, which offers a Reprint of the payment's receipt. */
  invoice: Invoice | null
}) {
  const isRefund = payment.kind === BillingPaymentKind.Refund

  return (
    <TableRow>
      <TableCell>
        <DateTime value={payment.received_at} />
      </TableCell>
      <TableCell>{payment.label}</TableCell>
      <TableCell>
        <PaymentMethodBadge method={payment.method} />
      </TableCell>
      <TableCell>{payment.received_by?.name ?? "—"}</TableCell>
      <TableCell className="max-w-64 truncate">
        {payment.remarks ??
          (payment.transaction_id
            ? `${payment.provider_label ?? ""} ${payment.transaction_id}`.trim()
            : "—")}
      </TableCell>
      <TableCell className={cn("text-right", isRefund && "text-destructive")}>
        <Money paisa={isRefund ? -payment.amount : payment.amount} />
      </TableCell>
      {invoice ? (
        <TableCell className="text-right">
          <PaymentReprint invoice={invoice} payment={payment} />
        </TableCell>
      ) : null}
    </TableRow>
  )
}

/**
 * The payment's receipt (the bill's Customer Copy as of that payment): whoever may print the bill,
 * or take that kind of payment (Due Collection, Refund Only), as the backend allows.
 */
function PaymentReprint({
  invoice,
  payment,
}: {
  invoice: Invoice
  payment: InvoicePayment
}) {
  const canPrint = useCan(SharedPermission.BillingPrint)
  const canCollectDue = useCan(SharedPermission.BillingDueCollect)
  const canRefund = useCan(SharedPermission.BillingRefund)
  const allowed =
    canPrint ||
    (payment.kind === BillingPaymentKind.DueCollection && canCollectDue) ||
    (payment.kind === BillingPaymentKind.Refund && canRefund)

  if (!allowed) {
    return null
  }

  return (
    <ReprintButton
      label={`${payment.label} receipt`}
      invoiceNo={invoice.invoice_no}
      print={(reprintReason) =>
        printInvoicePayment({
          invoiceId: invoice.id,
          paymentId: payment.id,
          reprintReason,
        })
      }
    />
  )
}

function TotalRow({
  label,
  paisa,
  strong = false,
  trailing = false,
}: {
  label: string
  paisa: number
  strong?: boolean
  /** An empty last cell under the Reprint column. */
  trailing?: boolean
}) {
  return (
    <TableRow>
      <TableCell colSpan={5} className="text-right">
        {label}
      </TableCell>
      <TableCell className={cn("text-right", strong && "font-semibold")}>
        <Money paisa={paisa} />
      </TableCell>
      {trailing ? <TableCell /> : null}
    </TableRow>
  )
}
