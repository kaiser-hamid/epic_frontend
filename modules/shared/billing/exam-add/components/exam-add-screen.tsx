"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { PlusIcon, ScanBarcodeIcon, XCircleIcon } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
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
  BillingStatus,
  PaymentStatus,
} from "@/modules/shared/billing/enums"
import {
  useAddedCollectionItems,
  useAddInvoiceItems,
  useItemAdditionQuote,
  usePrintInvoiceChange,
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
 * allows it. A discount that needs approval waits for the cash in-charge (Exam Add approvals).
 * Save prints the updated Customer Copy and the Lab / Non-Lab Copies of the new exams.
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
  const printChange = usePrintInvoiceChange()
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

  function print(saved: Invoice) {
    if (saved.added_change_id === undefined) {
      return
    }
    printChange.mutate(
      { invoiceId: saved.id, changeId: saved.added_change_id },
      {
        onSuccess: (blob) => {
          void sendInvoiceToPrinter(blob, saved.invoice_no).then((printed) => {
            if (printed) {
              toast.success(`Bill ${saved.invoice_no} sent to the printer`)
            }
          })
        },
        onError: (error) =>
          toast.error(`Exams added to ${saved.invoice_no} but not printed`, {
            description: invoiceErrorText(error),
          }),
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
          print(saved)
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

  const due =
    shown === undefined || paid === undefined
      ? undefined
      : shown.bill.due_amount - paid * 100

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
              <div className="flex flex-col gap-4">
                <ExamAddTotals
                  invoice={invoice}
                  shown={shown}
                  due={due}
                  isFetching={quote.isFetching}
                  isError={quote.isError}
                />
                <Button
                  type="submit"
                  className="self-end"
                  disabled={addItems.isPending || collectionItems.isPending}
                >
                  {addItems.isPending ? <Spinner /> : null}
                  Save
                </Button>
              </div>
            </CardContent>
          </Card>
          <InvoiceLines invoice={invoice} />
        </div>
      </Form>
    </FormProvider>
  )
}

/**
 * The new exams' amounts and the bill after the add, as the server prices them, plus what stays
 * due after the paid amount. The totals are never computed here.
 */
function ExamAddTotals({
  invoice,
  shown,
  due,
  isFetching,
  isError,
}: {
  invoice: Invoice
  shown: ItemAdditionQuote | undefined
  due: number | undefined
  isFetching: boolean
  isError: boolean
}) {
  const isOwed = due !== undefined && due > 0

  return (
    <dl className="grid w-full min-w-64 grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 self-start text-sm">
      <dt className="text-muted-foreground">New exams</dt>
      <dd className="text-right">
        <Money paisa={shown?.added.subtotal_amount ?? 0} />
      </dd>
      <dt className="text-muted-foreground">
        Discount
        {shown?.discount_name ? ` (${shown.discount_name})` : ""}
        {shown?.requires_approval ? " (Pending Approval)" : ""}
      </dt>
      <dd className="text-right">
        − <Money paisa={shown?.added.discount_amount ?? 0} />
      </dd>
      <dt className="border-t pt-1.5 text-muted-foreground">Bill payable</dt>
      <dd className="border-t pt-1.5 text-right">
        <Money paisa={invoice.amount} /> →{" "}
        <span className="font-semibold">
          <Money paisa={shown?.bill.amount ?? invoice.amount} />
        </span>
      </dd>
      <dt className="text-muted-foreground">Paid so far</dt>
      <dd className="text-right">
        <Money paisa={invoice.paid_amount} />
      </dd>
      <dt
        className={cn(
          "flex items-center gap-2 border-t pt-1.5 font-medium",
          isOwed && "text-destructive"
        )}
      >
        Due
        {isFetching ? <Spinner className="size-3" /> : null}
      </dt>
      <dd
        className={cn(
          "border-t pt-1.5 text-right font-semibold",
          isOwed && "text-destructive"
        )}
      >
        <Money paisa={due ?? 0} />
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
