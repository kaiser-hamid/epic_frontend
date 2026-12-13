"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CheckCircle2Icon, InfoIcon, ScanBarcodeIcon } from "lucide-react"
import { parseAsString, useQueryState } from "nuqs"
import { useEffect, useRef, useState } from "react"
import { FormProvider, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import { NumberControl, TextControl } from "@/components/form-controls"
import { Money } from "@/components/money"
import { ScanLookupBox } from "@/components/scan-lookup-box"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { FieldDescription } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { applyServerErrors } from "@/lib/form-errors"
import { BillingStatus } from "@/modules/shared/billing/enums"
import { CustomerCopyPreview } from "@/modules/shared/billing/invoices/components/customer-copy-preview"
import { InvoicePaymentHistory } from "@/modules/shared/billing/invoices/components/invoice-payment-history"
import { InvoiceSummary } from "@/modules/shared/billing/invoices/components/invoice-summary"
import { usePaymentReceipt } from "@/modules/shared/billing/invoices/components/use-payment-receipt"
import {
  InvoiceErrorCode,
  invoiceErrorText,
} from "@/modules/shared/billing/invoices/error-messages"
import {
  useFindInvoiceByNumber,
  useRefundInvoice,
} from "@/modules/shared/billing/invoices/queries"
import { MAX_TAKA } from "@/modules/shared/billing/invoices/schemas"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import {
  refundSchema,
  refundValues,
  type RefundValues,
} from "@/modules/shared/billing/refund-only/schemas"

/**
 * Billing > Refund Only: scan or type an invoice no and press Enter (or come from the Refunded list,
 * which opens `?invoice_no=`); the bill opens with its payments and its refund due, and the refund
 * (all or part) is paid in cash with a reason. Save also prints the updated Customer Copy as the
 * refund's receipt (the original). It never cancels anything: Order Cancel does.
 * The left 5/8 holds the form; the right 3/8 shows the bill's latest Customer Copy (A5 PDF).
 */
export function RefundScreen() {
  const scanRef = useRef<HTMLInputElement>(null)
  const lookup = useFindInvoiceByNumber()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  // Each lookup or save starts the form again (a new idempotency key, the new refund due).
  const [formKey, setFormKey] = useState(0)
  const receipt = usePaymentReceipt(invoice)

  function load(next: Invoice | null) {
    setInvoice(next)
    setFormKey((key) => key + 1)
  }

  // The Refunded list's Refund button opens the bill here.
  const [invoiceNo] = useQueryState("invoice_no", parseAsString)
  const { mutate: find } = lookup

  // `autoFocus` alone is unreliable behind the permission gate and Suspense.
  useEffect(() => {
    scanRef.current?.focus()
  }, [])

  useEffect(() => {
    if (invoiceNo) {
      find(invoiceNo, {
        onSuccess: (found) => load(found),
        onError: (error) => toast.error(invoiceErrorText(error)),
      })
    }
  }, [invoiceNo, find])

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
            <InvoicePaymentHistory invoice={invoice} />
            {invoice.refund_due_amount > 0 ? (
              <RefundForm
                key={formKey}
                invoice={invoice}
                printing={receipt.isPrinting}
                onSaved={(saved) => {
                  load(saved)
                  // The new refund is the last in the ledger; its first print is the original.
                  const refund = saved.payments?.at(-1)
                  if (refund) {
                    receipt.print(refund.id)
                  }
                  scanRef.current?.focus()
                  scanRef.current?.select()
                }}
              />
            ) : (
              <NothingToRefund invoice={invoice} />
            )}
          </>
        )}
      </div>
      <div className="lg:sticky lg:top-4 lg:col-span-3">
        <CustomerCopyPreview invoice={invoice} />
      </div>
    </div>
  )
}

function NothingToRefund({ invoice }: { invoice: Invoice }) {
  if ((invoice.refunded_amount ?? 0) > 0) {
    return (
      <Alert className="text-success *:[svg]:text-current">
        <CheckCircle2Icon />
        <AlertTitle>Refunded in full</AlertTitle>
        <AlertDescription>
          <Money paisa={invoice.refunded_amount ?? 0} /> was paid back on this
          invoice.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Alert>
      <InfoIcon />
      <AlertTitle>Nothing is to be refunded on this invoice</AlertTitle>
      <AlertDescription>
        {invoice.status === BillingStatus.Cancelled
          ? "Nothing was paid on it."
          : "A refund is due only after the order is cancelled (Order Cancel)."}
      </AlertDescription>
    </Alert>
  )
}

function RefundForm({
  invoice,
  printing,
  onSaved,
}: {
  invoice: Invoice
  printing: boolean
  onSaved: (saved: Invoice) => void
}) {
  const refund = useRefundInvoice()
  // One key per refund: a double click or a retry never pays back twice.
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const form = useForm<RefundValues>({
    resolver: zodResolver(refundSchema),
    defaultValues: refundValues(invoice.refund_due_amount),
  })
  const amount = useWatch({ control: form.control, name: "amount" })
  const refundDue = Math.floor(invoice.refund_due_amount / 100)

  function onSubmit(values: RefundValues) {
    refund.mutate(
      {
        id: invoice.id,
        idempotencyKey,
        amount: values.amount * 100,
        reason: values.reason,
      },
      {
        onSuccess: (saved) => {
          toast.success(`Refund paid on ${saved.invoice_no}`)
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

  const busy = refund.isPending || printing

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-2">
              Pay refund (cash)
              <span className="text-sm font-normal text-muted-foreground">
                Refund due <Money paisa={invoice.refund_due_amount} />
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1">
                <NumberControl
                  name="amount"
                  label="Refund"
                  required
                  max={MAX_TAKA}
                />
                {amount !== undefined && amount > refundDue ? (
                  <FieldDescription className="text-destructive">
                    More than the refund due (
                    <Money paisa={invoice.refund_due_amount} />
                    ).
                  </FieldDescription>
                ) : null}
              </div>
              <TextControl
                name="reason"
                label="Reason"
                required
                className="sm:col-span-2"
              />
            </div>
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
