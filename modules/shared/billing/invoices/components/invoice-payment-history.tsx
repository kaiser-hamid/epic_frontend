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
import { PaymentMethodBadge } from "@/modules/shared/billing/invoices/components/payment-method-badge"
import type {
  Invoice,
  InvoicePayment,
} from "@/modules/shared/billing/invoices/types"

/**
 * A bill's payment ledger, oldest first (Due Collection, Refund Only): every amount received, and
 * every refund paid back (shown negative), then what is payable, paid and due, plus what was
 * refunded and what is still to refund when there is any.
 */
export function InvoicePaymentHistory({ invoice }: { invoice: Invoice }) {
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
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => (
                <PaymentRow key={payment.id} payment={payment} />
              ))}
            </TableBody>
            <TableFooter>
              <TotalRow label="Payable" paisa={invoice.amount} />
              <TotalRow label="Paid" paisa={invoice.paid_amount} />
              <TotalRow label="Due" paisa={invoice.due_amount} strong />
              {refunded > 0 ? (
                <TotalRow label="Refunded" paisa={refunded} />
              ) : null}
              {invoice.refund_due_amount > 0 ? (
                <TotalRow
                  label="Refund due"
                  paisa={invoice.refund_due_amount}
                  strong
                />
              ) : null}
            </TableFooter>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

function PaymentRow({ payment }: { payment: InvoicePayment }) {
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
      <TableCell>{payment.received_by?.name ?? "Online"}</TableCell>
      <TableCell className="max-w-64 truncate">
        {payment.remarks ?? payment.gateway_transaction_no ?? "—"}
      </TableCell>
      <TableCell className={cn("text-right", isRefund && "text-destructive")}>
        <Money paisa={isRefund ? -payment.amount : payment.amount} />
      </TableCell>
    </TableRow>
  )
}

function TotalRow({
  label,
  paisa,
  strong = false,
}: {
  label: string
  paisa: number
  strong?: boolean
}) {
  return (
    <TableRow>
      <TableCell colSpan={5} className="text-right">
        {label}
      </TableCell>
      <TableCell className={cn("text-right", strong && "font-semibold")}>
        <Money paisa={paisa} />
      </TableCell>
    </TableRow>
  )
}
