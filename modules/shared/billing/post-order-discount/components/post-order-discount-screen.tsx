"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { BanIcon, InfoIcon, ScanBarcodeIcon } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { Controller, useForm, useWatch, type Control } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Form } from "@/components/form"
import { Money } from "@/components/money"
import { DecimalInput } from "@/components/number-input"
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { hasErrorCode } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import {
  BillingStatus,
  DiscountApprovalStatus,
  InvoiceChangeKind,
  PaymentStatus,
} from "@/modules/shared/billing/enums"
import { printInvoiceChange } from "@/modules/shared/billing/exam-add/api"
import { CustomerCopyPreview } from "@/modules/shared/billing/invoices/components/customer-copy-preview"
import { InvoiceChangeHistory } from "@/modules/shared/billing/invoices/components/invoice-change-history"
import { InvoiceScanBox } from "@/modules/shared/billing/invoices/components/invoice-scan-box"
import { InvoiceSummary } from "@/modules/shared/billing/invoices/components/invoice-summary"
import { sendInvoiceToPrinter } from "@/modules/shared/billing/invoices/components/send-invoice"
import {
  InvoiceErrorCode,
  invoiceErrorText,
} from "@/modules/shared/billing/invoices/error-messages"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import {
  useChangeInvoiceDiscount,
  useInvoiceDiscountQuote,
} from "@/modules/shared/billing/post-order-discount/queries"
import type { ExtraDiscountInput } from "@/modules/shared/billing/post-order-discount/types"

/** The longest reason the backend takes. */
const REASON_MAX = 500

/** Online statuses of a bill still waiting for its payment link to be paid. */
const awaitingLinkStatuses: readonly PaymentStatus[] = [
  PaymentStatus.AwaitingPayment,
  PaymentStatus.PartiallyPaid,
  PaymentStatus.LinkExpired,
]

const discountSchema = z
  .object({
    amount: z.number().min(0).optional(),
    percent: z.number().min(0).max(100, "Can't be more than 100%.").optional(),
    /** The field the in-charge typed in; the other one follows the quote. */
    typed: z.enum(["amount", "percent"]).nullable(),
    reason: z
      .string()
      .trim()
      .min(1, "Give a reason.")
      .max(REASON_MAX, `At most ${REASON_MAX} characters.`),
  })
  .refine(
    (values) => values.amount !== undefined || values.percent !== undefined,
    { path: ["amount"], message: "Type an amount or a %." }
  )

type DiscountValues = z.infer<typeof discountSchema>

const emptyDiscountValues: DiscountValues = {
  amount: undefined,
  percent: undefined,
  typed: null,
  reason: "",
}

/**
 * What the form sends: the field the in-charge typed in, the amount in paisa or the % in basis
 * points; null while it is empty.
 */
function extraDiscountInput({
  amount,
  percent,
  typed,
}: Pick<
  DiscountValues,
  "amount" | "percent" | "typed"
>): ExtraDiscountInput | null {
  if (typed === "amount" && amount !== undefined) {
    return { amount: Math.round(amount * 100) }
  }
  if (typed === "percent" && percent !== undefined) {
    return { rate_bp: Math.round(percent * 100) }
  }
  return null
}

/**
 * Billing > Post Order Discount: scan or type an invoice no and press Enter (or come from Exam Add
 * approvals' Make Discount, which opens `?invoice_no=`); the cash in-charge sets an extra discount
 * on top of the bill's policy, a Discount (Amt) in taka or a Discount (%) of the bill's exams and
 * services, with a reason. It replaces the bill's earlier extra discount (0 removes it); the
 * patient type and policy stay. It is given only while the bill has a due, and is at most that due
 * (the payable never drops below what was paid). Saving also approves the bill's pending Exam Add
 * discounts as they are, so they leave Exam Add approvals; on a bill with nothing due that is all
 * a save does, the extra discount staying as it is. Save &
 * Print prints the updated Customer Copy (the original).
 * The left 5/8 holds the form; the right 3/8 shows the bill's latest Customer Copy (A5 PDF).
 */
export function PostOrderDiscountScreen() {
  const scanRef = useRef<HTMLInputElement>(null)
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
    <div className="grid items-start gap-4 lg:grid-cols-8">
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
        <div className="grid gap-4 2xl:grid-cols-[18rem_1fr]">
          <InvoiceScanBox
            scanRef={scanRef}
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
            <BlockedState invoice={invoice} />
            {blockedReason(invoice) === null ? (
              <DiscountForm
                key={formKey}
                invoice={invoice}
                onSaved={(saved) => {
                  load(saved)
                  scanRef.current?.focus()
                  scanRef.current?.select()
                }}
              />
            ) : null}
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

/** The bill's Exam Add discounts still waiting for approval. */
function pendingAddCount(invoice: Invoice): number {
  return (invoice.changes ?? []).filter(
    (item) =>
      item.kind === InvoiceChangeKind.ItemsAdded &&
      item.approval?.status === DiscountApprovalStatus.Pending
  ).length
}

/** Why the bill's discount can't be changed now, or null when it can. */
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
      text: "Approve or reject the bill's discount in Discount approvals first.",
    }
  }
  if (awaitingLinkStatuses.includes(invoice.payment_status)) {
    return {
      title: "Waiting for the online payment",
      text: "This online invoice still waits for its link payment, so it can't be changed yet.",
    }
  }
  // With nothing due, a save only closes pending Exam Adds; without any there is nothing to do.
  if (invoice.due_amount === 0 && pendingAddCount(invoice) === 0) {
    return {
      title: "Nothing is due on this invoice",
      text: "A Post Order Discount is given only while the bill has a due.",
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

/** The server's quote for the extra discount on the form, refreshed shortly after it changes. */
function useDiscountQuote(invoiceId: number, control: Control<DiscountValues>) {
  const [amount, percent, typed] = useWatch({
    control,
    name: ["amount", "percent", "typed"],
  })
  const current = extraDiscountInput({ amount, percent, typed })
  const currentKey = JSON.stringify(current)
  const inputKey = useDebouncedValue(currentKey, 300)
  const input = useMemo(
    () => JSON.parse(inputKey) as ExtraDiscountInput | null,
    [inputKey]
  )

  const quote = useInvoiceDiscountQuote(invoiceId, input)

  return { quote, input, isEmpty: current === null }
}

function DiscountForm({
  invoice,
  onSaved,
}: {
  invoice: Invoice
  onSaved: (saved: Invoice) => void
}) {
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const extra = invoice.extra_discount_amount ?? 0
  // Nothing due: the extra discount stays as it is; saving only approves the pending Exam Adds.
  const noDue = invoice.due_amount === 0
  const form = useForm<DiscountValues>({
    resolver: zodResolver(discountSchema),
    defaultValues: noDue
      ? { ...emptyDiscountValues, amount: extra / 100, typed: "amount" }
      : emptyDiscountValues,
  })
  const change = useChangeInvoiceDiscount()
  const { quote, input, isEmpty } = useDiscountQuote(invoice.id, form.control)
  const { data, error: quoteFailure, isPlaceholderData } = quote
  const pendingAdds = pendingAddCount(invoice)

  // The field not typed in follows the server's answer: the % of an amount, the amount of a %.
  const { getValues, setValue } = form
  useEffect(() => {
    if (input === null || isPlaceholderData) {
      return
    }
    const fromAmount = "amount" in input
    if (getValues("typed") !== (fromAmount ? "amount" : "percent")) {
      return
    }
    if (fromAmount) {
      setValue(
        "percent",
        quoteFailure || !data ? undefined : data.extra_percent
      )
    } else {
      setValue(
        "amount",
        quoteFailure || !data ? undefined : data.extra_amount / 100
      )
    }
  }, [data, quoteFailure, input, isPlaceholderData, getValues, setValue])

  function onSubmit(values: DiscountValues) {
    const discount = extraDiscountInput(values)
    if (discount === null || change.isPending) {
      return
    }
    change.mutate(
      {
        invoiceId: invoice.id,
        idempotencyKey,
        discount,
        reason: values.reason,
      },
      {
        onSuccess: (saved) => {
          toast.success(`Discount changed on ${saved.invoice_no}`)
          if (saved.discount_change_id !== undefined) {
            void printSavedChange(saved, saved.discount_change_id)
          }
          onSaved(saved)
        },
        onError: (error) => {
          if (applyServerErrors(error, form.setError)) {
            return
          }
          if (hasErrorCode(error, InvoiceErrorCode.DiscountExceedsDue)) {
            form.setError(
              values.typed === "percent" ? "percent" : "amount",
              { type: "server", message: invoiceErrorText(error) },
              { shouldFocus: true }
            )
            return
          }
          toast.error(invoiceErrorText(error))
        },
      }
    )
  }

  const shown = isEmpty ? undefined : data
  const quoteError =
    quote.isError &&
    hasErrorCode(quote.error, InvoiceErrorCode.DiscountExceedsDue)
      ? invoiceErrorText(quote.error)
      : quote.isError
        ? "Couldn't price this discount."
        : null

  return (
    <Form
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex min-w-0 flex-col gap-4"
    >
      {pendingAdds > 0 ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>
            {pendingAdds} Exam Add{" "}
            {pendingAdds === 1 ? "discount" : "discounts"} waiting for approval
          </AlertTitle>
          <AlertDescription>
            {noDue
              ? `Nothing is due, so the extra discount can't change. Saving approves ${pendingAdds === 1 ? "it as it is" : "them as they are"}.`
              : `Saving approves ${pendingAdds === 1 ? "it as it is" : "them as they are"}, and the extra discount below is added on top.`}
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Extra discount</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-[1fr_18rem]">
          <div className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Controller
                name="amount"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="extra_amount">
                      Discount (Amt)
                    </FieldLabel>
                    <DecimalInput
                      id="extra_amount"
                      ref={field.ref}
                      value={field.value}
                      onChange={(next) => {
                        field.onChange(next)
                        setValue("typed", "amount")
                        if (next === undefined) {
                          setValue("percent", undefined)
                        }
                        form.clearErrors("percent")
                      }}
                      onBlur={field.onBlur}
                      placeholder={String(extra / 100)}
                      disabled={noDue}
                      autoFocus={!noDue}
                      aria-invalid={fieldState.invalid}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
              <Controller
                name="percent"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="extra_percent">
                      Discount (%)
                    </FieldLabel>
                    <DecimalInput
                      id="extra_percent"
                      ref={field.ref}
                      value={field.value}
                      onChange={(next) => {
                        field.onChange(next)
                        setValue("typed", "percent")
                        if (next === undefined) {
                          setValue("amount", undefined)
                        }
                        form.clearErrors("amount")
                      }}
                      onBlur={field.onBlur}
                      max={100}
                      disabled={noDue}
                      aria-invalid={fieldState.invalid}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            </div>
            <Controller
              name="reason"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="extra_reason">Reason</FieldLabel>
                  <Textarea
                    id="extra_reason"
                    {...field}
                    maxLength={REASON_MAX}
                    rows={2}
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          </div>
          <DiscountTotals
            invoice={invoice}
            shown={shown}
            isFetching={quote.isFetching}
            error={quoteError}
          />
        </CardContent>
        <div className="flex justify-end px-(--card-spacing)">
          <Button type="submit" disabled={change.isPending}>
            {change.isPending ? <Spinner /> : null}
            Save & Print
          </Button>
        </div>
      </Card>
    </Form>
  )
}

/**
 * The bill after the extra discount, as the server prices it: Total Item Amt, Total Discount,
 * Total Invoice Amt (the payable), Total Paid Amt and what stays Due. The bill as it is now until
 * a discount is typed. Never computed here.
 */
function DiscountTotals({
  invoice,
  shown,
  isFetching,
  error,
}: {
  invoice: Invoice
  shown: ReturnType<typeof useInvoiceDiscountQuote>["data"]
  isFetching: boolean
  error: string | null
}) {
  const bill = shown?.bill ?? {
    subtotal_amount: invoice.subtotal_amount,
    discount_amount: invoice.discount_amount,
    amount: invoice.amount,
    paid_amount: invoice.paid_amount,
    due_amount: invoice.due_amount,
  }
  const rows: [string, number][] = [
    ["Total Item Amt", bill.subtotal_amount],
    ["Total Discount", bill.discount_amount],
    ["Total Invoice Amt", bill.amount],
    ["Total Paid Amt", bill.paid_amount],
    ["Due", bill.due_amount],
  ]

  return (
    <div className="flex flex-col gap-2 text-sm">
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right tabular-nums">
              <Money paisa={value} />
            </dd>
          </div>
        ))}
      </dl>
      {isFetching ? <Spinner className="self-end" /> : null}
      {error ? <p className="text-destructive">{error}</p> : null}
    </div>
  )
}

/**
 * Prints the updated Customer Copy the change just saved (its original). Runs on its own, not as a
 * mutation of the form, because the form starts again with the saved bill right away; a failure
 * only toasts (the discount is saved).
 */
async function printSavedChange(
  saved: Invoice,
  changeId: number
): Promise<void> {
  let blob: Blob
  try {
    blob = await printInvoiceChange({ invoiceId: saved.id, changeId })
  } catch (error) {
    toast.error(`Discount changed on ${saved.invoice_no} but not printed`, {
      description: invoiceErrorText(error),
      duration: 15_000,
    })
    return
  }
  if (await sendInvoiceToPrinter(blob, saved.invoice_no)) {
    toast.success(`Bill ${saved.invoice_no} sent to the printer`)
  }
}
