"use client"

import { addYears } from "date-fns"
import { useEffect, useState } from "react"
import { Controller, useFormContext, useWatch } from "react-hook-form"

import { ChoiceGroup, type ChoiceOption } from "@/components/choice-group"
import { DateTimePicker } from "@/components/date-time-picker"
import { EnumSelect } from "@/components/enum-select"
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
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import {
  PaymentMethod,
  paymentMethodLabels,
  paymentProviderLabels,
} from "@/modules/shared/billing/enums"
import {
  billOptionsLayout,
  billOptionsRowClass,
} from "@/modules/shared/billing/invoices/components/bill-options-layout"
import { useInvoiceFormQuote } from "@/modules/shared/billing/invoices/components/invoice-totals"
import {
  MAX_TAKA,
  type InvoiceValues,
  type PaymentMethodValues,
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
        // A field of the bill's `billOptionsGridClass` grid: label beside the picker.
        <Field
          data-invalid={fieldState.invalid}
          className={billOptionsLayout.field}
        >
          <FieldLabel htmlFor="delivery_at" className={billOptionsLayout.label}>
            Delivery date
          </FieldLabel>
          <div className={billOptionsLayout.body}>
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
            className={billOptionsLayout.body}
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
    value: PaymentMethod.Other,
    label: paymentMethodLabels.other,
    tone: "info",
  },
] as const satisfies readonly ChoiceOption<PaymentMethod>[]

/**
 * New Bill Entry's Paid, Given and Change; its Payment method sits by Delivery date. For an Other
 * Payment nothing is handed over at the counter: Given follows Paid and Change is 0.
 */
export function InvoicePaymentFields() {
  const { shown } = useInvoiceFormQuote()
  const method = useWatch<InvoiceValues, "payment_method">({
    name: "payment_method",
  })

  return (
    <PaymentAmountFields
      isOther={method === PaymentMethod.Other}
      payable={shown === undefined ? undefined : Math.floor(shown.amount / 100)}
    />
  )
}

/**
 * New Bill Entry's Payment method, a field of its `billOptionsGridClass` grid, followed by the
 * Provider and Trx ID an Other Payment requires, together on the row under it.
 */
export function InvoicePaymentMethodField() {
  const method = useWatch<InvoiceValues, "payment_method">({
    name: "payment_method",
  })

  return (
    <>
      <PaymentMethodField inline />
      {method === PaymentMethod.Other ? (
        <div className={billOptionsRowClass}>
          <OtherPaymentFields inline />
        </div>
      ) : null}
    </>
  )
}

/**
 * Who took an Other Payment and its transaction id, both required. `inline`: fields of New Bill
 * Entry's grid, each label beside its input. Otherwise labels above, on the three columns of the
 * amounts below (Paid, Given, Change): Provider as wide as Paid, Trx ID across the other two.
 * `className` sets the gap to match those amounts.
 */
export function OtherPaymentFields({
  inline = false,
  className,
}: {
  inline?: boolean
  className?: string
}) {
  const { control } = useFormContext<PaymentMethodValues>()
  const layout = inline ? billOptionsLayout : stackedLayout

  const fields = (
    <>
      <Controller
        name="payment_provider"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid} className={layout?.field}>
            <FieldLabel htmlFor={field.name} className={layout?.label}>
              Provider
              <RequiredMark />
            </FieldLabel>
            <div className={layout?.body}>
              <EnumSelect
                id={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                labels={paymentProviderLabels}
                invalid={fieldState.invalid}
              />
            </div>
            <FieldError
              errors={[fieldState.error]}
              className={billOptionsLayout.body}
            />
          </Field>
        )}
      />
      <Controller
        name="transaction_id"
        control={control}
        render={({ field, fieldState }) => (
          <Field
            data-invalid={fieldState.invalid}
            className={cn(layout?.field, !inline && "sm:col-span-2")}
          >
            <FieldLabel htmlFor={field.name} className={layout?.label}>
              Trx ID
              <RequiredMark />
            </FieldLabel>
            <div className={layout?.body}>
              <Input
                id={field.name}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                maxLength={100}
                autoComplete="off"
                aria-invalid={fieldState.invalid}
              />
            </div>
            <FieldError errors={[fieldState.error]} className={layout?.body} />
          </Field>
        )}
      />
    </>
  )

  return inline ? (
    fields
  ) : (
    <div className={cn("grid gap-2 sm:grid-cols-3", className)}>{fields}</div>
  )
}

/** Outside the bill's grid: the input fills its column (a select is only as wide as its text). */
const stackedLayout = {
  field: undefined,
  label: undefined,
  body: "min-w-0 *:w-full",
}

/** Any form taking a payment: Payment method, Paid amount and Given (New Bill Entry, Exam Add). */
type PaymentFormValues = Pick<
  InvoiceValues,
  "payment_method" | "paid_amount" | "given_amount"
>

/**
 * Payment method (with an Other Payment's Provider and Trx ID), then Paid, Given and Change for
 * any form with those fields (Exam Add). `payable` (whole taka) is what Paid follows until typed
 * in.
 */
export function PaymentFields({ payable }: { payable: number | undefined }) {
  const { control } = useFormContext<PaymentFormValues>()
  const method = useWatch({ control, name: "payment_method" })
  const isOther = method === PaymentMethod.Other

  return (
    <div className="flex flex-col gap-2">
      <PaymentMethodField />
      {isOther ? <OtherPaymentFields /> : null}
      <PaymentAmountFields isOther={isOther} payable={payable} />
    </div>
  )
}

/**
 * Cash or Other Payment, for any form with `payment_method` and `given_amount` (New Bill Entry,
 * Exam Add, Due Collection). Changing it empties Given.
 */
export function PaymentMethodField({
  inline = false,
}: {
  /** The label beside the choices (New Bill Entry's grid) rather than above them. */
  inline?: boolean
}) {
  const { control, setValue } = useFormContext<PaymentFormValues>()
  // Inline: a field of the bill's grid, the choices at the start of the input column.
  const layout = inline
    ? { ...billOptionsLayout, body: "col-start-2" }
    : undefined

  return (
    <Controller
      name="payment_method"
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className={layout?.field}>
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
              // Cash is counted afresh; Other Payment's Given follows the paid amount.
              setValue("given_amount", undefined)
            }}
            onBlur={field.onBlur}
            options={paymentMethodOptions}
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
 * the counter count the cash. By Other Payment, Given always equals Paid (nothing is handed over
 * at the counter), so Change is 0. The due shows with the totals.
 */
export function PaymentAmountFields({
  isOther,
  payable,
}: {
  isOther: boolean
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

  // By Other Payment nothing is handed over at the counter: Given mirrors Paid, so Change is 0.
  useEffect(() => {
    if (isOther && given !== paid) {
      setValue("given_amount", paid)
    }
  }, [isOther, paid, given, setValue])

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
              disabled={isOther}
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
