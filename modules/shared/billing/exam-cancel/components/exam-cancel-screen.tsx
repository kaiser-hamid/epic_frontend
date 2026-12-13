"use client"

import { BanIcon, ScanBarcodeIcon, XCircleIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { Money } from "@/components/money"
import { ReasonDialog } from "@/components/reason-dialog"
import { ScanLookupBox } from "@/components/scan-lookup-box"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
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
import { ErrorCode, hasErrorCode } from "@/lib/api-error"
import { formatTaka } from "@/lib/format"
import {
  BillingItemStatus,
  BillingStatus,
  DiscountApprovalStatus,
  PaymentStatus,
} from "@/modules/shared/billing/enums"
import {
  CancelledLineBadge,
  cancelledLineClass,
} from "@/modules/shared/billing/invoices/components/cancelled-line-badge"
import { CustomerCopyPreview } from "@/modules/shared/billing/invoices/components/customer-copy-preview"
import { InvoiceChangeHistory } from "@/modules/shared/billing/invoices/components/invoice-change-history"
import { InvoiceSummary } from "@/modules/shared/billing/invoices/components/invoice-summary"
import {
  InvoiceErrorCode,
  invoiceErrorText,
} from "@/modules/shared/billing/invoices/error-messages"
import {
  useCancelInvoiceItems,
  useFindInvoiceByNumber,
} from "@/modules/shared/billing/invoices/queries"
import type {
  Invoice,
  InvoiceItem,
} from "@/modules/shared/billing/invoices/types"
import { testTypeLabels } from "@/modules/shared/test-catalog/enums"

/** Online statuses of a bill still waiting for its payment link to be paid. */
const awaitingLinkStatuses: readonly PaymentStatus[] = [
  PaymentStatus.AwaitingPayment,
  PaymentStatus.PartiallyPaid,
  PaymentStatus.LinkExpired,
]

/**
 * Billing > Exam Cancel: scan or type an invoice no and press Enter; tick the lines to take off
 * (exams, and the needles, tubes or urgent delivery item they no longer need) and cancel them
 * with a reason. The bill is repriced, each remaining line keeping its discount; the cancel
 * lowers the due first, and what was paid past the new payable becomes refund due (paid out in
 * Refund Only). Lines of a test type with a test taken (a Blood Bank case open) can't be ticked.
 * The left 5/8 holds the form; the right 3/8 shows the bill's latest Customer Copy (A5 PDF).
 */
export function ExamCancelScreen() {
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
            <BlockedState invoice={invoice} />
            <LineList
              // A new bill (or the same one reloaded) starts with nothing ticked.
              key={`${invoice.id}:${invoice.changes?.length ?? 0}`}
              invoice={invoice}
              onCancelled={(saved) => {
                setInvoice(saved)
                scanRef.current?.focus()
                scanRef.current?.select()
              }}
            />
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

/** Why no line of the bill may be cancelled now, or null when they may. */
function blockedReason(
  invoice: Invoice
): { title: string; text: string } | null {
  if (invoice.status === BillingStatus.Cancelled) {
    return {
      title: "This invoice is cancelled",
      text: "The whole order was cancelled (Order Cancel).",
    }
  }
  if (invoice.discount?.approval_status === DiscountApprovalStatus.Pending) {
    return {
      title: "The discount waits for approval",
      text: "Approve or reject the discount first; then exams can be cancelled.",
    }
  }
  if (awaitingLinkStatuses.includes(invoice.payment_status)) {
    return {
      title: "Waiting for the online payment",
      text: "This online invoice still waits for its link payment, so it can't be changed yet.",
    }
  }
  return null
}

function BlockedState({ invoice }: { invoice: Invoice }) {
  const blocked = blockedReason(invoice)
  if (blocked === null) {
    return null
  }

  return (
    <Alert variant="destructive">
      <BanIcon />
      <AlertTitle>{blocked.title}</AlertTitle>
      <AlertDescription>{blocked.text}</AlertDescription>
    </Alert>
  )
}

/** Why one line can't be ticked, or null when it can. */
function lineLock(invoice: Invoice, item: InvoiceItem): string | null {
  if (item.status === BillingItemStatus.Cancelled) {
    return "Already cancelled"
  }
  if (invoice.taken_test_types?.includes(item.test_type)) {
    return `${testTypeLabels[item.test_type]} test taken`
  }
  return null
}

function LineList({
  invoice,
  onCancelled,
}: {
  invoice: Invoice
  onCancelled: (saved: Invoice) => void
}) {
  const cancelItems = useCancelInvoiceItems()
  const [selected, setSelected] = useState<number[]>([])
  const [open, setOpen] = useState(false)
  const lines = invoice.items ?? []
  const editable = blockedReason(invoice) === null
  const chosen = lines.filter((item) => selected.includes(item.id))
  const chosenNet = chosen.reduce((sum, item) => sum + item.net_amount, 0)

  function toggle(id: number, checked: boolean) {
    setSelected((current) =>
      checked ? [...current, id] : current.filter((value) => value !== id)
    )
  }

  function onConfirm(reason: string) {
    cancelItems.mutate(
      { id: invoice.id, itemIds: selected, reason },
      {
        onSuccess: (saved) => {
          setOpen(false)
          toast.success(
            saved.refund_due_amount > 0
              ? `Cancelled. Refund due on ${saved.invoice_no}: ${formatTaka(saved.refund_due_amount)}`
              : `Cancelled on ${saved.invoice_no}`
          )
          onCancelled(saved)
        },
        onError: (error) => {
          if (hasErrorCode(error, ErrorCode.ValidationFailed)) {
            return
          }
          setOpen(false)
          toast.error(invoiceErrorText(error))
        },
      }
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Exams</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10" />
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
            {lines.map((item) => {
              const lock = lineLock(invoice, item)
              return (
                <TableRow key={item.id} className={cancelledLineClass(item)}>
                  <TableCell>
                    <Checkbox
                      aria-label={`Cancel ${item.code ?? ""} ${item.name ?? ""}`}
                      checked={selected.includes(item.id)}
                      disabled={!editable || lock !== null}
                      onCheckedChange={(checked) =>
                        toggle(item.id, checked === true)
                      }
                    />
                  </TableCell>
                  <TableCell>{item.code}</TableCell>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-2">
                      {item.name}
                      <CancelledLineBadge item={item} />
                      {lock !== null &&
                      item.status === BillingItemStatus.Active ? (
                        <span className="text-xs text-muted-foreground">
                          {lock}
                        </span>
                      ) : null}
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
              )
            })}
          </TableBody>
        </Table>

        {editable ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-body">
              {chosen.length === 0 ? (
                "Tick the exams to cancel, with their needles, tubes or urgent delivery item if no longer needed."
              ) : (
                <>
                  {chosen.length} {chosen.length === 1 ? "line" : "lines"}{" "}
                  ticked, net <Money paisa={chosenNet} />.
                </>
              )}
            </p>
            <Button
              type="button"
              variant="outline"
              className="text-destructive"
              disabled={chosen.length === 0}
              onClick={() => {
                cancelItems.reset()
                setOpen(true)
              }}
            >
              <XCircleIcon />
              Cancel Exams
            </Button>
          </div>
        ) : null}

        <ReasonDialog
          open={open}
          onOpenChange={setOpen}
          title={`Cancel ${chosen.length} ${chosen.length === 1 ? "line" : "lines"} on ${invoice.invoice_no}?`}
          description={
            <>
              {chosen.map((item) => item.code).join(", ")} will be taken off and
              the bill repriced. It lowers the due first; whatever was paid past
              the new payable becomes refund due in Refund Only. This cannot be
              undone.
            </>
          }
          label="Reason for cancelling"
          confirmLabel="Cancel Exams"
          destructive
          pending={cancelItems.isPending}
          error={cancelItems.error}
          onConfirm={onConfirm}
        />
      </CardContent>
    </Card>
  )
}
