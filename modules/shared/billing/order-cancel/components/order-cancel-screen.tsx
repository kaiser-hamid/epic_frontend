"use client"

import { BanIcon, ScanBarcodeIcon, XCircleIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { DateTime } from "@/components/date-time"
import { Money } from "@/components/money"
import { ScanLookupBox } from "@/components/scan-lookup-box"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { BillingStatus, InvoiceAction } from "@/modules/shared/billing/enums"
import {
  CancelledLineBadge,
  cancelledLineClass,
} from "@/modules/shared/billing/invoices/components/cancelled-line-badge"
import { InvoiceCancelButton } from "@/modules/shared/billing/invoices/components/invoice-cancel-button"
import { CustomerCopyPreview } from "@/modules/shared/billing/invoices/components/customer-copy-preview"
import { InvoiceChangeHistory } from "@/modules/shared/billing/invoices/components/invoice-change-history"
import { InvoiceSummary } from "@/modules/shared/billing/invoices/components/invoice-summary"
import {
  InvoiceErrorCode,
  invoiceErrorText,
} from "@/modules/shared/billing/invoices/error-messages"
import { useFindInvoiceByNumber } from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"

/**
 * Billing > Order Cancel: scan or type an invoice no and press Enter; the bill opens with its
 * exams, and the whole order is cancelled with a reason. Whatever was paid becomes refund due
 * (paid out in Refund Only). A bill with a test already taken (a Blood Bank case open) can't be
 * cancelled; the backend decides it (`allowed_actions`).
 * The left 5/8 holds the form; the right 3/8 shows the bill's latest Customer Copy (A5 PDF),
 * stamped CANCELLED once the order is cancelled.
 */
export function OrderCancelScreen() {
  const scanRef = useRef<HTMLInputElement>(null)
  const lookup = useFindInvoiceByNumber()
  const [invoice, setInvoice] = useState<Invoice | null>(null)

  // `autoFocus` alone is unreliable behind the permission gate and Suspense.
  useEffect(() => {
    scanRef.current?.focus()
  }, [])

  return (
    <div className="grid items-start gap-4 lg:grid-cols-8">
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
        <div className="grid gap-4 2xl:grid-cols-[18rem_1fr]">
          <ScanLookupBox
            scanRef={scanRef}
            title="Find invoice"
            label="Invoice no"
            lookup={lookup}
            errorText={invoiceErrorText}
            notFoundCodes={[InvoiceErrorCode.InvoiceNotFound]}
            onFound={(found) => setInvoice(found)}
            onNotFound={() => setInvoice(null)}
          />
          {invoice ? <InvoiceSummary invoice={invoice} /> : null}
        </div>

        {invoice === null ? (
          <Card>
            <CardContent>
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ScanBarcodeIcon />
                  </EmptyMedia>
                  <EmptyTitle>No invoice loaded</EmptyTitle>
                  <EmptyDescription>
                    Scan or type an invoice no and press Enter.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            </CardContent>
          </Card>
        ) : (
          <>
            <CancelState
              invoice={invoice}
              onCancelled={(cancelled) => {
                setInvoice(cancelled)
                scanRef.current?.focus()
                scanRef.current?.select()
              }}
            />
            <ExamList invoice={invoice} />
            <InvoiceChangeHistory
              changes={invoice.changes ?? []}
              invoice={invoice}
            />
          </>
        )}
      </div>
      <div className="lg:sticky lg:top-4 lg:col-span-3">
        <CustomerCopyPreview invoice={invoice} />
      </div>
    </div>
  )
}

function CancelState({
  invoice,
  onCancelled,
}: {
  invoice: Invoice
  onCancelled: (cancelled: Invoice) => void
}) {
  if (invoice.status === BillingStatus.Cancelled) {
    return (
      <Alert variant="destructive">
        <XCircleIcon />
        <AlertTitle>This invoice is cancelled</AlertTitle>
        <AlertDescription>
          {invoice.cancellation ? (
            <p>
              Cancelled <DateTime value={invoice.cancellation.cancelled_at} />
              {invoice.cancellation.cancelled_by
                ? ` by ${invoice.cancellation.cancelled_by.name}`
                : ""}
              : {invoice.cancellation.reason}
            </p>
          ) : null}
          {invoice.refund_due_amount > 0 ? (
            <p>
              Refund due: <Money paisa={invoice.refund_due_amount} />, paid out
              in Refund Only.
            </p>
          ) : null}
        </AlertDescription>
      </Alert>
    )
  }

  if (!invoice.allowed_actions.includes(InvoiceAction.Cancel)) {
    return (
      <Alert variant="destructive">
        <BanIcon />
        <AlertTitle>This invoice can&apos;t be cancelled</AlertTitle>
        <AlertDescription>
          A test on it has already been taken (for example, its Blood Bank case
          is open).
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-body">
          Every exam on this invoice is cancelled.{" "}
          {invoice.paid_amount > 0 ? (
            <>
              <Money paisa={invoice.paid_amount} /> paid on it becomes refund
              due, paid out in Refund Only.
            </>
          ) : (
            "Nothing was paid on it."
          )}
        </p>
        <InvoiceCancelButton invoice={invoice} onCancelled={onCancelled} />
      </CardContent>
    </Card>
  )
}

function ExamList({ invoice }: { invoice: Invoice }) {
  const lines = invoice.items ?? []

  return (
    <Card>
      <CardHeader>
        <CardTitle>Exams</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">Sl</TableHead>
              <TableHead>Exam ID</TableHead>
              <TableHead>Exam name</TableHead>
              <TableHead>Department</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Discount</TableHead>
              <TableHead className="text-right">Net</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((item, index) => (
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
                <TableCell>{item.department_name ?? "—"}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {item.quantity}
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
        </Table>
      </CardContent>
    </Card>
  )
}
