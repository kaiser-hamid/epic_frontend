"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { ScanBarcodeIcon, XCircleIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Controller, FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { DateTime } from "@/components/date-time"
import { Form } from "@/components/form"
import { RequiredMark } from "@/components/required-mark"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import { isApiError } from "@/lib/api-error"
import { BillingStatus } from "@/modules/shared/billing/enums"
import { CustomerCopyPreview } from "@/modules/shared/billing/invoices/components/customer-copy-preview"
import { InvoiceChangeHistory } from "@/modules/shared/billing/invoices/components/invoice-change-history"
import { InvoiceReferralFields } from "@/modules/shared/billing/invoices/components/invoice-referral-fields"
import { InvoiceScanBox } from "@/modules/shared/billing/invoices/components/invoice-scan-box"
import { InvoiceSummary } from "@/modules/shared/billing/invoices/components/invoice-summary"
import { invoiceErrorText } from "@/modules/shared/billing/invoices/error-messages"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import { useChangeInvoiceReferral } from "@/modules/shared/billing/referral-change/queries"
import {
  referralChangeSchema,
  referralChangeValues,
  referralUnchanged,
  type ReferralChangeValues,
} from "@/modules/shared/billing/referral-change/schemas"
import { AddDoctorButton } from "@/modules/shared/doctor/components/add-doctor-dialog"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCanAny } from "@/modules/shared/rbac/use-can"

/** The longest reason the backend takes. */
const REASON_MAX = 500

/** The API's flat referral fields, as the form's `referral.*` paths. */
const referralFields = ["is_self_referral", "doctor_id", "second_doctor_id"]

/**
 * Billing > Referral Change: scan or type an invoice no and press Enter; the bill opens with its
 * referring doctor (or self referral) and second doctor to change, using the bill form's doctor
 * search and Add Doctor, with a required reason. Nothing else on the bill changes (the referral
 * remark and marketing staff stay; staff: Order Update). A save that changes nothing saves
 * nothing. The left 5/8 holds the form; the right 3/8 shows the bill's latest Customer Copy.
 */
export function ReferralChangeScreen() {
  const scanRef = useRef<HTMLInputElement>(null)
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  // Each lookup or save starts the form again from the bill as it is now.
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
            {invoice.status === BillingStatus.Cancelled ? (
              <CancelledAlert invoice={invoice} />
            ) : (
              <ReferralChangeForm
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
      <div className="lg:sticky lg:top-4 lg:col-span-3">
        <CustomerCopyPreview invoice={invoice} />
      </div>
    </div>
  )
}

function CancelledAlert({ invoice }: { invoice: Invoice }) {
  return (
    <Alert variant="destructive">
      <XCircleIcon />
      <AlertTitle>
        This invoice is cancelled, so it can&apos;t be changed
      </AlertTitle>
      {invoice.cancellation ? (
        <AlertDescription>
          Cancelled <DateTime value={invoice.cancellation.cancelled_at} />:{" "}
          {invoice.cancellation.reason}
        </AlertDescription>
      ) : null}
    </Alert>
  )
}

function ReferralChangeForm({
  invoice,
  onSaved,
}: {
  invoice: Invoice
  onSaved: (saved: Invoice) => void
}) {
  const changeReferral = useChangeInvoiceReferral()
  // The backend lets these add a doctor (DoctorPolicy::create).
  const canAddDoctor = useCanAny([
    SharedPermission.DoctorCreate,
    SharedPermission.BillingCreate,
    SharedPermission.BillingReferralChange,
  ])
  const form = useForm<ReferralChangeValues>({
    resolver: zodResolver(referralChangeSchema),
    defaultValues: referralChangeValues(invoice),
  })

  function onSubmit(values: ReferralChangeValues) {
    if (referralUnchanged(invoice, values)) {
      toast.info("Nothing changed")
      return
    }
    const { referral } = values
    changeReferral.mutate(
      {
        invoiceId: invoice.id,
        isSelfReferral: referral.is_self_referral,
        doctorId: referral.doctor_id ?? null,
        secondDoctorId: referral.second_doctor_id ?? null,
        reason: values.reason,
      },
      {
        onSuccess: (saved) => {
          toast.success(`Referral changed on ${saved.invoice_no}`)
          onSaved(saved)
        },
        onError: (error) => {
          if (isApiError(error) && error.isValidation) {
            let first = true
            for (const [field, messages] of Object.entries(error.errors)) {
              const path = referralFields.includes(field)
                ? `referral.${field}`
                : field
              form.setError(
                path as keyof ReferralChangeValues,
                { type: "server", message: messages[0] },
                { shouldFocus: first }
              )
              first = false
            }
            return
          }
          toast.error(invoiceErrorText(error))
        },
      }
    )
  }

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <Card>
          <CardHeader>
            <CardTitle>Referral</CardTitle>
            {canAddDoctor ? (
              <CardAction>
                <AddDoctorButton />
              </CardAction>
            ) : null}
          </CardHeader>
          <CardContent>
            <InvoiceReferralFields
              initial={invoice.referral ?? null}
              showRemarkAndStaff={false}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <Controller
              name="reason"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid} className="flex-1">
                  <FieldLabel htmlFor="referral_reason">
                    Change reason
                    <RequiredMark />
                  </FieldLabel>
                  <Textarea
                    id="referral_reason"
                    {...field}
                    maxLength={REASON_MAX}
                    rows={2}
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Button type="submit" disabled={changeReferral.isPending}>
              {changeReferral.isPending ? <Spinner /> : null}
              Save
            </Button>
          </CardContent>
        </Card>
      </Form>
    </FormProvider>
  )
}
