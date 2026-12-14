"use client"

import { addYears } from "date-fns"
import { useEffect, useState } from "react"
import { Controller, useFormContext, useWatch } from "react-hook-form"

import { ChoiceGroup, type ChoiceOption } from "@/components/choice-group"
import { DateTimePicker } from "@/components/date-time-picker"
import { inlineLayout } from "@/components/form-controls"
import { Money } from "@/components/money"
import { NumberInput } from "@/components/number-input"
import { RequiredMark } from "@/components/required-mark"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field"
import { cn } from "@/lib/utils"
import {
  PaymentMethod,
  paymentMethodLabels,
} from "@/modules/shared/billing/enums"
import { useInvoiceFormQuote } from "@/modules/shared/billing/invoices/components/invoice-totals"
import {
  MAX_TAKA,
  type InvoiceValues,
} from "@/modules/shared/billing/invoices/schemas"

/**
 * When the reports will be ready; printed on every copy of the bill. Date and time sit in one
 * box, each picked from its own list: the calendar offers today up to a year ahead (Dhaka).
 */
export function InvoiceDeliveryField() {
  const { control } = useFormContext<InvoiceValues>()
  const [[today, lastDay]] = useState(() => {
    const now = new Date()
    return [now, addYears(now, 1)] as const
  })

  return (
    <Controller
      name="delivery_at"
      control={control}
      render={({ field, fieldState }) => (
        // Label beside the picker; its width is the form's (a third of the bill's fields).
        <Field data-invalid={fieldState.invalid} className={inlineLayout.field}>
          <FieldLabel htmlFor="delivery_at" className={inlineLayout.label}>
            Delivery date
          </FieldLabel>
          <div className={inlineLayout.body}>
            <DateTimePicker
              id="delivery_at"
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              min={today}
              max={lastDay}
              invalid={fieldState.invalid}
            />
          </div>
          <FieldError
            errors={[fieldState.error]}
            className={inlineLayout.body}
          />
        </Field>
      )}
    />
  )
}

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
  },
] as const satisfies readonly ChoiceOption<PaymentMethod>[]

/**
 * Payment method (Cash by default), then Paid, Given and Change. For an online bill the paid
 * amount is what the payment link texted to the patient charges (the rest stays due), Given
 * follows it and Change is 0; the bill prints once that amount is paid.
 */
/** New Bill Entry's Paid, Given and Change; its Payment method sits by Delivery date. */
export function InvoicePaymentFields() {
  const { shown } = useInvoiceFormQuote()
  const method = useWatch<InvoiceValues, "payment_method">({
    name: "payment_method",
  })

  return (
    <PaymentAmountFields
      isOnline={method === PaymentMethod.Online}
      payable={shown === undefined ? undefined : Math.floor(shown.amount / 100)}
    />
  )
}

/** New Bill Entry's Payment method, its label beside the choices. */
export function InvoicePaymentMethodField({
  className,
}: {
  className?: string
}) {
  return (
    <PaymentMethodField onlineDisabled={false} inline className={className} />
  )
}

/** Any form taking a payment: Payment method, Paid amount and Given (New Bill Entry, Exam Add). */
type PaymentFormValues = Pick<
  InvoiceValues,
  "payment_method" | "paid_amount" | "given_amount"
>

/**
 * Payment method, then Paid, Given and Change for any form with those fields. `payable` (whole
 * taka) is what Paid follows until typed in; `onlineDisabled` offers Cash only (Exam Add).
 */
export function PaymentFields({
  payable,
  onlineDisabled = false,
}: {
  payable: number | undefined
  onlineDisabled?: boolean
}) {
  const { control } = useFormContext<PaymentFormValues>()
  const method = useWatch({ control, name: "payment_method" })
  const isOnline = method === PaymentMethod.Online

  return (
    <div className="flex flex-col gap-2">
      <PaymentMethodField onlineDisabled={onlineDisabled} />
      <PaymentAmountFields isOnline={isOnline} payable={payable} />
    </div>
  )
}

function PaymentMethodField({
  onlineDisabled,
  inline = false,
  className,
}: {
  onlineDisabled: boolean
  /** The label beside the choices, both at the right end, rather than the label above them. */
  inline?: boolean
  className?: string
}) {
  const { control, setValue } = useFormContext<PaymentFormValues>()
  // Inline: label and choices take their own width, pushed to the right end of the field.
  const layout = inline
    ? {
        field:
          "grid grid-cols-[auto_auto] items-center justify-end gap-x-1 gap-y-0.5",
        label: inlineLayout.label,
        body: "col-start-2",
      }
    : undefined

  return (
    <Controller
      name="payment_method"
      control={control}
      render={({ field, fieldState }) => (
        <Field
          data-invalid={fieldState.invalid}
          className={cn(layout?.field, className)}
        >
          <FieldTitle id="payment_method_label" className={layout?.label}>
            Payment method
          </FieldTitle>
          <ChoiceGroup
            // Beside the label, on one line.
            className={cn(layout?.body, inline && "flex-nowrap")}
            id="payment_method"
            ref={field.ref}
            value={field.value}
            onChange={(next) => {
              field.onChange(next)
              // Cash is counted afresh; online's Given follows the paid amount.
              setValue("given_amount", undefined)
            }}
            onBlur={field.onBlur}
            options={
              onlineDisabled
                ? paymentMethodOptions.map((option) => ({
                    ...option,
                    disabled: option.value === PaymentMethod.Online,
                  }))
                : paymentMethodOptions
            }
            invalid={fieldState.invalid}
            aria-labelledby="payment_method_label"
          />
          <FieldError errors={[fieldState.error]} className={layout?.body} />
        </Field>
      )}
    />
  )
}

/**
 * Paid amount, Given and Change on one line, in whole taka. Paid follows the server's payable
 * until the user types in it; Change is Given − Paid. Only Paid is saved; Given and Change help
 * the counter count the cash. Online, Given always equals Paid (nothing is handed over at the
 * counter), so Change is 0. The due shows with the totals.
 */
function PaymentAmountFields({
  isOnline,
  payable,
}: {
  isOnline: boolean
  payable: number | undefined
}) {
  const { control, setValue, getFieldState } =
    useFormContext<PaymentFormValues>()
  const [paidEdited, setPaidEdited] = useState(false)
  const [paid, given] = useWatch({
    control,
    name: ["paid_amount", "given_amount"],
  })

  useEffect(() => {
    if (!paidEdited && payable !== undefined) {
      setValue("paid_amount", payable, {
        shouldValidate: getFieldState("paid_amount").invalid,
      })
    }
  }, [paidEdited, payable, setValue, getFieldState])

  // Online nothing is handed over at the counter: Given mirrors Paid, so Change is 0.
  useEffect(() => {
    if (isOnline && given !== paid) {
      setValue("given_amount", paid)
    }
  }, [isOnline, paid, given, setValue])

  const change =
    given === undefined || paid === undefined ? undefined : given - paid

  return (
    <div className="grid grid-cols-3 gap-2">
      <Controller
        name="paid_amount"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="paid_amount">
              Paid amount
              <RequiredMark />
            </FieldLabel>
            <NumberInput
              id="paid_amount"
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={(next) => {
                setPaidEdited(true)
                field.onChange(next)
              }}
              onBlur={field.onBlur}
              max={MAX_TAKA}
              aria-invalid={fieldState.invalid}
            />
            {payable !== undefined && paid !== undefined && paid > payable ? (
              <FieldDescription className="text-destructive">
                More than the payable (<Money paisa={payable * 100} />
                ).
              </FieldDescription>
            ) : null}
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Controller
        name="given_amount"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="given_amount">Given</FieldLabel>
            <NumberInput
              id="given_amount"
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              max={MAX_TAKA}
              disabled={isOnline}
              aria-invalid={fieldState.invalid}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Field>
        <FieldLabel htmlFor="change_amount">Change</FieldLabel>
        <ReadOnlyTaka id="change_amount" taka={change} />
        {change !== undefined && change < 0 ? (
          <FieldDescription className="text-destructive">
            Given is less than the paid amount.
          </FieldDescription>
        ) : null}
      </Field>
    </div>
  )
}

/** A worked-out amount shown like an input; "—" until it can be worked out, red when negative. */
function ReadOnlyTaka({ id, taka }: { id: string; taka: number | undefined }) {
  return (
    <output
      id={id}
      aria-live="polite"
      className={cn(
        "flex h-7 items-center rounded-control border bg-background px-2 text-sm",
        taka !== undefined && taka < 0 && "text-destructive"
      )}
    >
      {taka === undefined ? (
        <span className="text-muted-foreground">—</span>
      ) : (
        <Money paisa={taka * 100} />
      )}
    </output>
  )
}
