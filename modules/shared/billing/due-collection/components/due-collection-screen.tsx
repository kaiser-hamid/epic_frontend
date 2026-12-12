"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import {
  CheckCircle2Icon,
  PrinterIcon,
  ScanBarcodeIcon,
  XCircleIcon,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { FormProvider, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { ChoiceGroup, type ChoiceOption } from "@/components/choice-group"
import { DateTime } from "@/components/date-time"
import { Form } from "@/components/form"
import { NumberControl, TextControl } from "@/components/form-controls"
import { Money } from "@/components/money"
import { ReasonDialog } from "@/components/reason-dialog"
import { ScanLookupBox } from "@/components/scan-lookup-box"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ErrorCode, hasErrorCode } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { cn } from "@/lib/utils"
import {
  dueCollectionSchema,
  dueCollectionValues,
  type DueCollectionValues,
} from "@/modules/shared/billing/due-collection/schemas"
import {
  BillingStatus,
  PaymentMethod,
  paymentMethodLabels,
} from "@/modules/shared/billing/enums"
import { CustomerCopyPreview } from "@/modules/shared/billing/invoices/components/customer-copy-preview"
import { InvoiceSummary } from "@/modules/shared/billing/invoices/components/invoice-summary"
import { PaymentMethodBadge } from "@/modules/shared/billing/invoices/components/payment-method-badge"
import { sendInvoiceToPrinter } from "@/modules/shared/billing/invoices/components/send-invoice"
import {
  InvoiceErrorCode,
  invoiceErrorText,
} from "@/modules/shared/billing/invoices/error-messages"
import {
  useCollectInvoiceDue,
  useFindInvoiceByNumber,
  usePrintInvoicePayment,
} from "@/modules/shared/billing/invoices/queries"
import type {
  Invoice,
  InvoicePayment,
} from "@/modules/shared/billing/invoices/types"
import { MAX_TAKA } from "@/modules/shared/billing/invoices/schemas"

/**
 * Billing > Due Collection: scan or type an invoice no and press Enter; the bill opens with its
 * payments and what is due, and the due (all or part) is taken in cash. Save also prints the
 * updated Customer Copy as the payment's receipt; each payment can be reprinted with a reason.
 * The left 5/8 holds the form; the right 3/8 shows the bill's latest Customer Copy (A5 PDF).
 */
export function DueCollectionScreen() {
  const scanRef = useRef<HTMLInputElement>(null)
  const lookup = useFindInvoiceByNumber()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  // Each lookup or save starts the form again (a new idempotency key, the new due).
  const [formKey, setFormKey] = useState(0)
  const receipt = usePaymentReceipt(invoice)

  function load(next: Invoice | null) {
    setInvoice(next)
    setFormKey((key) => key + 1)
  }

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
            onFound={(found) => load(found)}
            onNotFound={() => load(null)}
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
            <PaymentHistory invoice={invoice} onReprint={receipt.print} />
            {invoice.status === BillingStatus.Cancelled ? (
              <Alert variant="destructive">
                <XCircleIcon />
                <AlertTitle>
                  This invoice is cancelled, so no due can be collected
                </AlertTitle>
              </Alert>
            ) : invoice.due_amount <= 0 ? (
              <Alert className="text-success *:[svg]:text-current">
                <CheckCircle2Icon />
                <AlertTitle>Nothing is due on this invoice</AlertTitle>
              </Alert>
            ) : (
              <CollectionForm
                key={formKey}
                invoice={invoice}
                printing={receipt.isPrinting}
                onSaved={(saved) => {
                  load(saved)
                  // The new payment is the last in the ledger; its first print is the original.
                  const payment = saved.payments?.at(-1)
                  if (payment) {
                    receipt.print(payment.id)
                  }
                  scanRef.current?.focus()
                  scanRef.current?.select()
                }}
              />
            )}
          </>
        )}
      </div>
      <div className="lg:sticky lg:top-4 lg:col-span-3">
        <CustomerCopyPreview invoice={invoice} />
      </div>
      {receipt.reasonDialog}
    </div>
  )
}

/**
 * Logs and prints a payment's receipt (the bill's Customer Copy) on the report printer. A
 * payment printed before asks for a reason first (`REPRINT_REASON_REQUIRED`).
 */
function usePaymentReceipt(invoice: Invoice | null) {
  const printPayment = usePrintInvoicePayment()
  const [reprintOf, setReprintOf] = useState<number | null>(null)

  function print(paymentId: number, reprintReason?: string) {
    if (invoice === null || printPayment.isPending) {
      return
    }
    const { id, invoice_no: invoiceNo } = invoice
    printPayment.mutate(
      { invoiceId: id, paymentId, reprintReason },
      {
        onSuccess: (blob) => {
          setReprintOf(null)
          void sendInvoiceToPrinter(blob, invoiceNo).then((printed) => {
            if (printed) {
              toast.success(`Receipt of ${invoiceNo} sent to the printer`)
            }
          })
        },
        onError: (error) => {
          if (hasErrorCode(error, ErrorCode.ReprintReasonRequired)) {
            setReprintOf(paymentId)
            return
          }
          toast.error(invoiceErrorText(error))
        },
      }
    )
  }

  const reasonDialog = (
    <ReasonDialog
      open={reprintOf !== null}
      onOpenChange={(open) => setReprintOf(open ? reprintOf : null)}
      title={`Print duplicate receipt of ${invoice?.invoice_no ?? ""}`}
      description="This receipt was printed before. Enter why it is being printed again; it prints as “Duplicate Copy”."
      label="Reprint reason"
      confirmLabel="Print"
      pending={printPayment.isPending}
      onConfirm={(reason) => {
        if (reprintOf !== null) {
          print(reprintOf, reason)
        }
      }}
    />
  )

  return { print, isPrinting: printPayment.isPending, reasonDialog }
}

function PaymentHistory({
  invoice,
  onReprint,
}: {
  invoice: Invoice
  onReprint: (paymentId: number) => void
}) {
  const payments = invoice.payments ?? []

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
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Collected by</TableHead>
                <TableHead>Remarks</TableHead>
                <TableHead className="w-10">
                  <span className="sr-only">Receipt</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => (
                <PaymentRow
                  key={payment.id}
                  payment={payment}
                  onReprint={onReprint}
                />
              ))}
            </TableBody>
            <TableFooter>
              <TotalRow label="Payable" paisa={invoice.amount} />
              <TotalRow label="Paid" paisa={invoice.paid_amount} />
              <TotalRow label="Due" paisa={invoice.due_amount} strong />
            </TableFooter>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

function PaymentRow({
  payment,
  onReprint,
}: {
  payment: InvoicePayment
  onReprint: (paymentId: number) => void
}) {
  return (
    <TableRow>
      <TableCell>
        <DateTime value={payment.received_at} />
      </TableCell>
      <TableCell>{payment.label}</TableCell>
      <TableCell>
        <PaymentMethodBadge method={payment.method} />
      </TableCell>
      <TableCell className="text-right">
        <Money paisa={payment.amount} />
      </TableCell>
      <TableCell>{payment.received_by?.name ?? "Online"}</TableCell>
      <TableCell className="max-w-64 truncate">
        {payment.remarks ?? payment.gateway_transaction_no ?? "—"}
      </TableCell>
      <TableCell>
        {payment.method === PaymentMethod.Cash ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Print receipt"
            title="Print receipt"
            onClick={() => onReprint(payment.id)}
          >
            <PrinterIcon />
          </Button>
        ) : null}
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
      <TableCell colSpan={3} className="text-right">
        {label}
      </TableCell>
      <TableCell className={cn("text-right", strong && "font-semibold")}>
        <Money paisa={paisa} />
      </TableCell>
      <TableCell colSpan={3} />
    </TableRow>
  )
}

/**
 * Shown like the bill form's Payment method. Dues are taken in cash only for now (online methods
 * come later), so Cash stays chosen and Online Payment is disabled; the method is not sent.
 */
const paymentMethodOptions = [
  {
    value: PaymentMethod.Cash,
    label: paymentMethodLabels.cash,
    tone: "success",
  },
  {
    value: PaymentMethod.Online,
    label: paymentMethodLabels.online,
    tone: "info",
    disabled: true,
  },
] as const satisfies readonly ChoiceOption<PaymentMethod>[]

function CollectionForm({
  invoice,
  printing,
  onSaved,
}: {
  invoice: Invoice
  printing: boolean
  onSaved: (saved: Invoice) => void
}) {
  const collect = useCollectInvoiceDue()
  // One key per collection: a double click or a retry never takes the money twice.
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const form = useForm<DueCollectionValues>({
    resolver: zodResolver(dueCollectionSchema),
    defaultValues: dueCollectionValues(invoice.due_amount),
  })
  const [amount, given] = useWatch({
    control: form.control,
    name: ["amount", "given_amount"],
  })
  const due = Math.floor(invoice.due_amount / 100)
  const change =
    given === undefined || amount === undefined ? undefined : given - amount

  function onSubmit(values: DueCollectionValues) {
    collect.mutate(
      {
        id: invoice.id,
        idempotencyKey,
        amount: values.amount * 100,
        remarks: values.remarks,
      },
      {
        onSuccess: (saved) => {
          toast.success(`Due collected on ${saved.invoice_no}`)
          onSaved(saved)
        },
        onError: (error) => {
          if (!applyServerErrors(error, form.setError)) {
            toast.error(invoiceErrorText(error))
          }
        },
      }
    )
  }

  const busy = collect.isPending || printing

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-2">
              Collect due
              <span className="text-sm font-normal text-muted-foreground">
                Due <Money paisa={invoice.due_amount} />
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field>
              <FieldTitle id="payment_method_label">Payment method</FieldTitle>
              <ChoiceGroup
                id="payment_method"
                value={PaymentMethod.Cash}
                onChange={() => undefined}
                options={paymentMethodOptions}
                aria-labelledby="payment_method_label"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1">
                <NumberControl
                  name="amount"
                  label="Payment"
                  required
                  max={MAX_TAKA}
                />
                {amount !== undefined && amount > due ? (
                  <FieldDescription className="text-destructive">
                    More than the due (<Money paisa={invoice.due_amount} />
                    ).
                  </FieldDescription>
                ) : null}
              </div>
              <NumberControl name="given_amount" label="Given" max={MAX_TAKA} />
              <Field>
                <FieldLabel htmlFor="change_amount">Change</FieldLabel>
                <output
                  id="change_amount"
                  aria-live="polite"
                  className={cn(
                    "flex h-9 items-center rounded-md border bg-muted/50 px-3 text-sm",
                    change !== undefined && change < 0 && "text-destructive"
                  )}
                >
                  {change === undefined ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <Money paisa={change * 100} />
                  )}
                </output>
              </Field>
            </div>
            <TextControl name="remarks" label="Payment remarks" />
            <div className="flex justify-end">
              <Button type="submit" disabled={busy}>
                {busy ? <Spinner /> : null}
                Save
              </Button>
            </div>
          </CardContent>
        </Card>
      </Form>
    </FormProvider>
  )
}
