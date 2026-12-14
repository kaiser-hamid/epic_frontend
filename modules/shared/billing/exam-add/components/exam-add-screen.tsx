"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { PlusIcon, ScanBarcodeIcon, XCircleIcon } from "lucide-react"
import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import { FormProvider, useForm, useWatch, type Control } from "react-hook-form"
import { toast } from "sonner"

import { DateTime } from "@/components/date-time"
import { Form } from "@/components/form"
import { TextControl } from "@/components/form-controls"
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
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { cn } from "@/lib/utils"
import {
  BillingItemStatus,
  BillingPaymentKind,
  BillingStatus,
  PaymentStatus,
} from "@/modules/shared/billing/enums"
import { printInvoiceChange } from "@/modules/shared/billing/exam-add/api"
import {
  useAddedCollectionItems,
  useAddInvoiceItems,
  useItemAdditionQuote,
} from "@/modules/shared/billing/exam-add/queries"
import {
  emptyExamAddValues,
  examAddSchema,
  type ExamAddValues,
} from "@/modules/shared/billing/exam-add/schemas"
import type { ItemAdditionQuote } from "@/modules/shared/billing/exam-add/types"
import {
  billedLines,
  isVacuetteLine,
  withVacuetteLines,
  type BilledLine,
} from "@/modules/shared/billing/invoices/api"
import { InvoiceChangeHistory } from "@/modules/shared/billing/invoices/components/invoice-change-history"
import { PaymentFields } from "@/modules/shared/billing/invoices/components/invoice-payment-fields"
import { InvoiceSummary } from "@/modules/shared/billing/invoices/components/invoice-summary"
import { TestLinesFields } from "@/modules/shared/billing/invoices/components/test-lines-fields"
import { sendInvoiceToPrinter } from "@/modules/shared/billing/invoices/components/send-invoice"
import {
  InvoiceErrorCode,
  invoiceErrorMessages,
  invoiceErrorText,
} from "@/modules/shared/billing/invoices/error-messages"
import { useFindInvoiceByNumber } from "@/modules/shared/billing/invoices/queries"
import { TestItemKind } from "@/modules/shared/test-catalog/enums"
import type {
  Invoice,
  InvoiceItem,
} from "@/modules/shared/billing/invoices/types"

/** An online bill still waiting for its link payment takes no exam until it is paid or expired. */
const awaitingOnline: readonly PaymentStatus[] = [
  PaymentStatus.AwaitingPayment,
  PaymentStatus.PartiallyPaid,
  PaymentStatus.LinkExpired,
]

/**
 * Billing > Exam Add: scan or type an invoice no and press Enter. The new exams are entered like
 * on the bill form (with Add Vacuette for their needles and tubes) and priced at the bill's
 * discount, each with its amount after discount; the bill's lines show on the right. Cash only:
 * the paid amount follows the new due, and what is not paid stays due where the patient type
 * allows it. On a bill whose discount needs approval, the new exams take General Patient's rates and
 * that discount waits for the cash in-charge (Discount approvals, type Exam Add).
 * Save & Print saves, then prints the updated Customer Copy and the Lab / Non-Lab Copies of the
 * new exams.
 */
export function ExamAddScreen() {
  const scanRef = useRef<HTMLInputElement>(null)
  const lookup = useFindInvoiceByNumber()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  // Each lookup or save starts the form again, with a new idempotency key.
  const [formKey, setFormKey] = useState(0)

  function load(next: Invoice | null) {
    setInvoice(next)
    setFormKey((key) => key + 1)
  }

  // `autoFocus` alone is unreliable behind the permission gate and Suspense.
  useEffect(() => {
    scanRef.current?.focus()
  }, [])

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 xl:grid-cols-[20rem_1fr]">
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
          {invoice.status === BillingStatus.Cancelled ? (
            <BlockedAlert
              title="This invoice is cancelled, so no exam can be added"
              invoice={invoice}
              description={
                invoice.cancellation ? (
                  <>
                    Cancelled{" "}
                    <DateTime value={invoice.cancellation.cancelled_at} />:{" "}
                    {invoice.cancellation.reason}
                  </>
                ) : null
              }
            />
          ) : awaitingOnline.includes(invoice.payment_status) ? (
            <BlockedAlert
              title="This invoice is waiting for its online payment"
              invoice={invoice}
              description="Add exams once the payment link is paid or has expired."
            />
          ) : (
            <ExamAddForm
              key={formKey}
              invoice={invoice}
              onSaved={(saved) => {
                load(saved)
                scanRef.current?.focus()
                scanRef.current?.select()
              }}
            />
          )}
          <InvoiceChangeHistory
            changes={invoice.changes ?? []}
            invoice={invoice}
          />
        </>
      )}
    </div>
  )
}

function BlockedAlert({
  title,
  description,
  invoice,
}: {
  title: string
  description: React.ReactNode
  invoice: Invoice
}) {
  return (
    <>
      <Alert variant="destructive">
        <XCircleIcon />
        <AlertTitle>{title}</AlertTitle>
        {description ? (
          <AlertDescription>{description}</AlertDescription>
        ) : null}
      </Alert>
      <InvoiceLines invoice={invoice} />
    </>
  )
}

/** The bill's active lines: cancelled ones are left out. */
function activeLines(invoice: Invoice): InvoiceItem[] {
  return (invoice.items ?? []).filter(
    (item) => item.status !== BillingItemStatus.Cancelled
  )
}

/** The bill's active lines; refreshed after each add. */
function InvoiceLines({ invoice }: { invoice: Invoice }) {
  const items = activeLines(invoice)

  return (
    <Card>
      <CardHeader>
        <CardTitle>On this invoice</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item</TableHead>
              <TableHead className="text-right">Net</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="flex items-center gap-2">
                      <span className="font-medium">{item.code}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {item.name}
                      {item.quantity > 1 ? ` × ${item.quantity}` : ""}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums">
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

/**
 * The server's quote for the exams on the form, refreshed shortly after they change. `isCurrent`:
 * it answered the form exactly as it is now.
 */
function useExamAddQuote(invoiceId: number, control: Control<ExamAddValues>) {
  const items = useWatch({ control, name: "items" })
  const lines = billedLines(items)
  const currentKey = lines.length === 0 ? "" : JSON.stringify(lines)
  const inputKey = useDebouncedValue(currentKey, 300)
  const input = useMemo(
    () => (inputKey === "" ? null : (JSON.parse(inputKey) as BilledLine[])),
    [inputKey]
  )
  const quote = useItemAdditionQuote(invoiceId, input)
  const shown: ItemAdditionQuote | undefined =
    input === null ? undefined : quote.data

  return { quote, shown }
}

function ExamAddForm({
  invoice,
  onSaved,
}: {
  invoice: Invoice
  onSaved: (saved: Invoice) => void
}) {
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const form = useForm<ExamAddValues>({
    resolver: zodResolver(examAddSchema),
    defaultValues: emptyExamAddValues,
  })
  const collectionItems = useAddedCollectionItems()
  const addItems = useAddInvoiceItems()
  const { quote, shown } = useExamAddQuote(invoice.id, form.control)
  const paid = useWatch({ control: form.control, name: "paid_amount" })
  // Tests and services already on the bill are not offered again (needles and tubes may be).
  const billedItems = activeLines(invoice).flatMap((item) =>
    item.kind === TestItemKind.Consumable
      ? []
      : [
          {
            id: item.test_item_id,
            code: item.code ?? "",
            name: item.catalog_name ?? item.name ?? "",
          },
        ]
  )

  function addVacuette() {
    const items = billedLines(
      form.getValues("items").filter((line) => !isVacuetteLine(line))
    ).map(({ test_item_id, quantity }) => ({ test_item_id, quantity }))
    if (items.length === 0) {
      toast.error("Add a test first.")
      return
    }
    collectionItems.mutate(
      { invoiceId: invoice.id, items },
      {
        onSuccess: (vacuette) => {
          form.setValue(
            "items",
            withVacuetteLines(form.getValues("items"), vacuette),
            { shouldDirty: true }
          )
          form.clearErrors("items")
          toast.success(
            vacuette.length === 0
              ? "These tests need no needle or tube."
              : "Vacuette added. Check the total, then save."
          )
        },
        onError: (error) => {
          toast.error(errorMessage(error, invoiceErrorMessages))
        },
      }
    )
  }

  function onSubmit(values: ExamAddValues) {
    if (collectionItems.isPending || addItems.isPending) {
      return
    }
    addItems.mutate(
      {
        invoiceId: invoice.id,
        idempotencyKey,
        items: billedLines(values.items),
        paidAmount: values.paid_amount * 100,
        reason: values.reason,
      },
      {
        onSuccess: (saved) => {
          toast.success(`Exams added to ${saved.invoice_no}`)
          if (saved.added_change_id !== undefined) {
            void printSavedChange(saved, saved.added_change_id)
          }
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

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex min-w-0 flex-col gap-4"
      >
        <Card>
          <CardHeader>
            <CardTitle>Add exams</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <TestLinesFields
              quote={shown}
              showNetAmount
              billedItems={billedItems}
              actions={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={collectionItems.isPending}
                  onClick={addVacuette}
                >
                  {collectionItems.isPending ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <PlusIcon data-icon="inline-start" />
                  )}
                  Add Vacuette
                </Button>
              }
            />
          </CardContent>
        </Card>

        <div className="grid items-start gap-4 xl:grid-cols-[1fr_24rem]">
          <Card>
            <CardHeader>
              <CardTitle>Payment</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-6 lg:grid-cols-[1fr_auto]">
              <div className="flex flex-col gap-4">
                <PaymentFields
                  payable={
                    shown === undefined
                      ? undefined
                      : Math.floor(shown.bill.due_amount / 100)
                  }
                  onlineDisabled
                />
                <TextControl name="reason" label="Reason (optional)" />
              </div>
              <ExamAddTotals
                invoice={invoice}
                shown={shown}
                paidNow={paid}
                isFetching={quote.isFetching}
                isError={quote.isError}
              />
            </CardContent>
            <div className="flex justify-end px-(--card-spacing)">
              <Button
                type="submit"
                disabled={addItems.isPending || collectionItems.isPending}
              >
                {addItems.isPending ? <Spinner /> : null}
                Save & Print
              </Button>
            </div>
          </Card>
          <InvoiceLines invoice={invoice} />
        </div>
      </Form>
    </FormProvider>
  )
}

/**
 * Prints what the add just saved hands over (the updated Customer Copy and the new exams' Lab /
 * Non-Lab Copies, its original). Runs on its own, not as a mutation of the form, because the form
 * starts again with the saved bill right away; a failure only toasts (the add is saved).
 */
async function printSavedChange(
  saved: Invoice,
  changeId: number
): Promise<void> {
  let blob: Blob
  try {
    blob = await printInvoiceChange({ invoiceId: saved.id, changeId })
  } catch (error) {
    toast.error(`Exams added to ${saved.invoice_no} but not printed`, {
      description: invoiceErrorText(error),
      duration: 15_000,
    })
    return
  }
  if (await sendInvoiceToPrinter(blob, saved.invoice_no)) {
    toast.success(`Bill ${saved.invoice_no} sent to the printer`)
  }
}

/**
 * The bill after the add, as the server prices it: Total Item Amt and Total Invoice Amt (the
 * payable), every payment already received (the initial one and each due collection), the Due
 * Payment typed now for the new exams, any Cash Refund, Total Paid Amt (received − refunded + Due
 * Payment), Total Discount and what stays Due. Due Payment, Total Paid Amt and Due follow the
 * Paid amount as it is typed. The totals are never computed here; only the typed payment is added.
 */
function ExamAddTotals({
  invoice,
  shown,
  paidNow,
  isFetching,
  isError,
}: {
  invoice: Invoice
  shown: ItemAdditionQuote | undefined
  /** Paid amount typed for the new exams, in taka. */
  paidNow: number | undefined
  isFetching: boolean
  isError: boolean
}) {
  const payments = invoice.payments ?? []
  const received = payments.filter(
    (payment) => payment.kind !== BillingPaymentKind.Refund
  )
  const refunded = payments
    .filter((payment) => payment.kind === BillingPaymentKind.Refund)
    .reduce((sum, payment) => sum + payment.amount, 0)
  const duePayment = (paidNow ?? 0) * 100
  const invoiceAmount = shown?.bill.amount ?? invoice.amount
  const totalPaid = invoice.paid_amount + duePayment
  const due = Math.max(0, invoiceAmount - totalPaid)
  const isOwed = due > 0

  return (
    <dl className="grid w-full min-w-64 grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 self-start text-sm">
      <dt className="text-muted-foreground">Total Item Amt</dt>
      <dd className="text-right">
        <Money paisa={shown?.bill.subtotal_amount ?? invoice.subtotal_amount} />
      </dd>
      <dt className="flex items-center gap-2 font-medium">
        Total Invoice Amt
        {isFetching ? <Spinner className="size-3" /> : null}
      </dt>
      <dd className="text-right font-semibold">
        <Money paisa={invoiceAmount} />
      </dd>
      {received.map((payment) => (
        <Fragment key={payment.id}>
          <dt className="text-muted-foreground">
            {payment.kind === BillingPaymentKind.Initial
              ? "Initial Payment"
              : payment.label}
          </dt>
          <dd className="text-right">
            <Money paisa={payment.amount} />
          </dd>
        </Fragment>
      ))}
      <dt className="text-muted-foreground">Due Payment</dt>
      <dd className="text-right">
        <Money paisa={duePayment} />
      </dd>
      <dt className="text-muted-foreground">Cash Refund</dt>
      <dd className="text-right">
        {refunded > 0 ? "− " : ""}
        <Money paisa={refunded} />
      </dd>
      <dt className="border-t pt-1.5 font-medium">Total Paid Amt</dt>
      <dd className="border-t pt-1.5 text-right font-semibold">
        <Money paisa={totalPaid} />
      </dd>
      <dt className="text-muted-foreground">
        Total Discount
        {shown?.requires_approval ? " (Pending Approval)" : ""}
      </dt>
      <dd className="text-right">
        <Money paisa={shown?.bill.discount_amount ?? invoice.discount_amount} />
      </dd>
      <dt
        className={cn(
          "border-t pt-1.5 font-medium",
          isOwed && "text-destructive"
        )}
      >
        Due
      </dt>
      <dd
        className={cn(
          "border-t pt-1.5 text-right font-semibold",
          isOwed && "text-destructive"
        )}
      >
        <Money paisa={due} />
      </dd>
      {shown && !shown.allows_due ? (
        <dd className="col-span-2 text-xs text-muted-foreground">
          This patient type must pay it all now.
        </dd>
      ) : null}
      {isError ? (
        <dd className="col-span-2 text-xs text-destructive">
          Totals could not be calculated. They are calculated again on save.
        </dd>
      ) : null}
    </dl>
  )
}
