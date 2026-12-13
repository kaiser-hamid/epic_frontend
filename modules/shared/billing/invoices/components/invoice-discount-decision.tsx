"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CheckIcon, XIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Form } from "@/components/form"
import { Money } from "@/components/money"
import { DecimalInput } from "@/components/number-input"
import { ReasonDialog } from "@/components/reason-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { ErrorCode, hasErrorCode } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { formatTaka } from "@/lib/format"
import { InvoiceAction } from "@/modules/shared/billing/enums"
import {
  InvoiceErrorCode,
  invoiceErrorText,
} from "@/modules/shared/billing/invoices/error-messages"
import {
  useApproveInvoiceDiscount,
  useRejectInvoiceDiscount,
} from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"

/** The longest decision remark the backend takes. */
const REMARK_MAX = 500

/**
 * Approve and Reject for a bill's pending discount, shown when the backend offers them
 * (`allowed_actions`: the discount is pending and the user holds its approval permission in the
 * bill's branch). Approve keeps the requested amount unless the in-charge types another amount or
 * percent; Reject asks for a remark. Both are final and reprice the bill.
 */
export function InvoiceDiscountDecisionButtons({
  invoice,
  size = "default",
}: {
  invoice: Invoice
  size?: "default" | "sm"
}) {
  const [approving, setApproving] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const reject = useRejectInvoiceDiscount()

  const canApprove = invoice.allowed_actions.includes(
    InvoiceAction.ApproveDiscount
  )
  const canReject = invoice.allowed_actions.includes(
    InvoiceAction.RejectDiscount
  )
  if (!canApprove && !canReject) {
    return null
  }

  function onReject(remark: string) {
    reject.mutate(
      { id: invoice.id, remark },
      {
        onSuccess: (record) => {
          setRejecting(false)
          toast.success(`Discount on ${record.invoice_no} rejected`)
        },
        onError: (error) => {
          if (hasErrorCode(error, ErrorCode.ValidationFailed)) {
            return
          }
          setRejecting(false)
          toast.error(invoiceErrorText(error))
        },
      }
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      {canApprove ? (
        <Button type="button" size={size} onClick={() => setApproving(true)}>
          <CheckIcon />
          Approve
        </Button>
      ) : null}
      {canReject ? (
        <Button
          type="button"
          variant="outline"
          size={size}
          className="text-destructive"
          onClick={() => {
            reject.reset()
            setRejecting(true)
          }}
        >
          <XIcon />
          Reject
        </Button>
      ) : null}
      {canApprove ? (
        <ApproveDiscountDialog
          invoice={invoice}
          open={approving}
          onOpenChange={setApproving}
        />
      ) : null}
      <ReasonDialog
        open={rejecting}
        onOpenChange={setRejecting}
        title={`Reject the discount on ${invoice.invoice_no}?`}
        description={`The ${formatTaka(invoice.discount?.requested_amount ?? 0)} discount comes off and the patient owes it. This cannot be undone.`}
        label="Remark"
        confirmLabel="Reject"
        destructive
        maxLength={REMARK_MAX}
        pending={reject.isPending}
        error={reject.error}
        onConfirm={onReject}
      />
    </div>
  )
}

const approveSchema = z.object({
  amount: z.number().min(0).optional(),
  percent: z.number().min(0).max(100, "Can't be more than 100%.").optional(),
  remark: z.string().trim().max(REMARK_MAX),
})

type ApproveValues = z.infer<typeof approveSchema>

const emptyApproveValues: ApproveValues = {
  amount: undefined,
  percent: undefined,
  remark: "",
}

/** What an approval sends: nothing (as requested), or another amount (paisa) or rate, and a remark. */
export type DiscountApprovalBody = {
  amount?: number
  rate_bp?: number
  remark: string
}

/** The bill's pending discount, decided through `DiscountApproveDialog`. */
function ApproveDiscountDialog({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: Invoice
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const approve = useApproveInvoiceDiscount()
  const customPercent = invoice.discount?.custom_percent

  return (
    <DiscountApproveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Approve the discount on ${invoice.invoice_no}`}
      name={invoice.discount?.name ?? null}
      requested={invoice.discount?.requested_amount ?? 0}
      requestedPercent={customPercent ?? null}
      maxAmount={invoice.discount_limits?.max_amount}
      onApprove={async (body) => {
        const record = await approve.mutateAsync({ id: invoice.id, ...body })
        toast.success(`Discount on ${record.invoice_no} approved`)
      }}
    />
  )
}

/**
 * Approve as requested (both fields empty), or with another Discount (Amt) in taka or Discount (%)
 * of the tests it covers; typing in one clears the other. The amount may be larger than requested
 * up to `maxAmount`; the server checks it again. `onApprove` rejects with the server's error:
 * field errors and `DISCOUNT_EXCEEDS_DUE` stay in the dialog, anything else closes it with a toast.
 */
export function DiscountApproveDialog({
  open,
  onOpenChange,
  title,
  name,
  requested,
  requestedPercent = null,
  maxAmount,
  onApprove,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  name: string | null
  requested: number
  requestedPercent?: number | null
  maxAmount: number | undefined
  onApprove: (body: DiscountApprovalBody) => Promise<void>
}) {
  const [pending, setPending] = useState(false)
  const form = useForm<ApproveValues>({
    resolver: zodResolver(
      approveSchema.refine(
        (values) =>
          maxAmount === undefined ||
          values.amount === undefined ||
          Math.round(values.amount * 100) <= maxAmount,
        {
          path: ["amount"],
          message: `Can't be more than ${formatTaka(maxAmount ?? 0)}.`,
        }
      )
    ),
    defaultValues: emptyApproveValues,
  })
  const [amount, percent] = useWatch({
    control: form.control,
    name: ["amount", "percent"],
  })

  const { reset: resetForm } = form

  useEffect(() => {
    if (!open) {
      resetForm(emptyApproveValues)
    }
  }, [open, resetForm])

  async function onSubmit(values: ApproveValues) {
    const body: DiscountApprovalBody = {
      remark: values.remark,
      ...(values.amount !== undefined
        ? { amount: Math.round(values.amount * 100) }
        : values.percent !== undefined
          ? { rate_bp: Math.round(values.percent * 100) }
          : {}),
    }
    setPending(true)
    try {
      await onApprove(body)
      onOpenChange(false)
    } catch (error) {
      if (applyServerErrors(error, form.setError)) {
        return
      }
      if (hasErrorCode(error, InvoiceErrorCode.DiscountExceedsDue)) {
        form.setError(
          amount === undefined && percent !== undefined ? "percent" : "amount",
          { type: "server", message: invoiceErrorText(error) },
          { shouldFocus: true }
        )
        return
      }
      onOpenChange(false)
      toast.error(invoiceErrorText(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={pending ? undefined : onOpenChange}>
      <DialogContent>
        <Form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {name ? `${name}: ` : ""}
              <Money paisa={requested} /> requested
              {requestedPercent !== null ? ` (${requestedPercent}%)` : ""}. This
              cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 sm:grid-cols-2">
            <Controller
              name="amount"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="approve_amount">
                    Discount (Amt)
                  </FieldLabel>
                  <DecimalInput
                    id="approve_amount"
                    ref={field.ref}
                    value={field.value}
                    onChange={(next) => {
                      field.onChange(next)
                      form.setValue("percent", undefined)
                      form.clearErrors("percent")
                    }}
                    onBlur={field.onBlur}
                    placeholder={String(requested / 100)}
                    autoFocus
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
                  <FieldLabel htmlFor="approve_percent">
                    Discount (%)
                  </FieldLabel>
                  <DecimalInput
                    id="approve_percent"
                    ref={field.ref}
                    value={field.value}
                    onChange={(next) => {
                      field.onChange(next)
                      form.setValue("amount", undefined)
                      form.clearErrors("amount")
                    }}
                    onBlur={field.onBlur}
                    max={100}
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          </div>

          <Controller
            name="remark"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="approve_remark">Remark</FieldLabel>
                <Textarea
                  {...field}
                  id="approve_remark"
                  rows={2}
                  maxLength={REMARK_MAX}
                  aria-invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner /> : null}
              Approve
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
