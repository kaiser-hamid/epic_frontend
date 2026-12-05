"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage, hasErrorCode, isApiError } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { PaymentMethod } from "@/modules/shared/billing/enums"
import { InvoiceDiscountFields } from "@/modules/shared/billing/invoices/components/invoice-discount-fields"
import { InvoicePatientFields } from "@/modules/shared/billing/invoices/components/invoice-patient-fields"
import {
  InvoiceDeliveryField,
  InvoicePaymentFields,
} from "@/modules/shared/billing/invoices/components/invoice-payment-fields"
import { InvoiceReferralFields } from "@/modules/shared/billing/invoices/components/invoice-referral-fields"
import { InvoiceTestItemsFields } from "@/modules/shared/billing/invoices/components/invoice-test-items-fields"
import { InvoiceTotals } from "@/modules/shared/billing/invoices/components/invoice-totals"
import { printSavedInvoice } from "@/modules/shared/billing/invoices/components/send-invoice"
import {
  InvoiceErrorCode,
  invoiceErrorMessages,
} from "@/modules/shared/billing/invoices/error-messages"
import { useCreateInvoice } from "@/modules/shared/billing/invoices/queries"
import {
  defaultDeliveryAt,
  emptyInvoiceValues,
  recordTestTypes,
  invoiceSchema,
  type InvoiceValues,
} from "@/modules/shared/billing/invoices/schemas"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { AddDoctorButton } from "@/modules/shared/doctor/components/add-doctor-dialog"
import { useCan, useCanAny } from "@/modules/shared/rbac/use-can"
import {
  testTypeLabels,
  type TestType,
} from "@/modules/shared/test-catalog/enums"

/**
 * Fields a test type's module asks for besides the tests (Blood Bank: "Care of"), supplied by
 * that module. They write under `test_type_details.*` and are shown only while an item that opens
 * the module's record (a Blood Bank process item, not a charge) is on the bill.
 */
export type TestTypeDetailsFields = Partial<Record<TestType, React.ReactNode>>

/**
 * New Bill Entry. One save registers the patient (if new) and the bill, which may mix test
 * types; with a Blood Bank process item it also opens the Blood Bank case. Either way the page
 * moves on to the saved bill (`/billing/invoices/{id}`), which survives a reload.
 *
 * - Cash ("Save & Print"): the saved bill is printed straight away (Customer, Lab and Non-Lab
 *   Copies) for staff who may print. Only cash bills print with a due.
 * - Online Payment ("Save Invoice"): the bill is saved and its payment link texted to the
 *   patient. The bill page then offers Refresh Invoice and Resend Link, and Print once paid.
 *
 * The page stays mounted when the user navigates away and back, so after a save the form is
 * remounted (new key), which drops every value and starts a new idempotency key.
 */
export function InvoiceForm({
  testTypeDetails = {},
}: {
  testTypeDetails?: TestTypeDetailsFields
}) {
  const [session, setSession] = useState(0)
  return (
    <InvoiceEntryForm
      key={session}
      testTypeDetails={testTypeDetails}
      onSaved={() => setSession((current) => current + 1)}
    />
  )
}

function InvoiceEntryForm({
  testTypeDetails,
  onSaved,
}: {
  testTypeDetails: TestTypeDetailsFields
  onSaved: () => void
}) {
  const router = useRouter()
  const createInvoice = useCreateInvoice()
  const canPrint = useCan(SharedPermission.BillingPrint)
  // The backend lets both add a doctor (DoctorPolicy::create).
  const canAddDoctor = useCanAny([
    SharedPermission.DoctorCreate,
    SharedPermission.BillingCreate,
  ])
  // One per form session: a double click or a retry after a lost response returns the same bill.
  const [idempotencyKey] = useState(() => crypto.randomUUID())

  const form = useForm<InvoiceValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: { ...emptyInvoiceValues, delivery_at: defaultDeliveryAt() },
  })
  const lines = useWatch({ control: form.control, name: "items" })
  const paymentMethod = useWatch({
    control: form.control,
    name: "payment_method",
  })
  const detailTestTypes = recordTestTypes(lines).filter(
    (testType) => testTypeDetails[testType] !== undefined
  )
  const hasDetails = detailTestTypes.length > 0

  // Details belong to the items that ask for them; without such items none are sent.
  useEffect(() => {
    if (!hasDetails) {
      form.setValue("test_type_details", {})
    }
  }, [hasDetails, form])

  function onSubmit(values: InvoiceValues) {
    if (createInvoice.isPending || createInvoice.isSuccess) {
      return
    }
    createInvoice.mutate(
      {
        values,
        idempotencyKey,
        // Only these test types' modules (Blood Bank: "Care of") take bill details.
        detailTestTypes: Object.keys(testTypeDetails) as TestType[],
      },
      {
        onSuccess: (record) => {
          if (record.payment_method === PaymentMethod.Online) {
            toast.success(
              `Invoice ${record.invoice_no} saved; the payment link was sent to the patient`
            )
          } else {
            toast.success(`Bill ${record.invoice_no} saved`)
            if (canPrint) {
              // Keeps running on the bill page; reports through toasts.
              void printSavedInvoice(record.id, record.invoice_no)
            }
          }
          router.push(`/billing/invoices/${record.id}`)
          onSaved()
        },
        onError: (error) => {
          if (applyServerErrors(error, form.setError)) {
            // The percent is sent in basis points, under another key than the form's field.
            const percentError =
              isApiError(error) && error.errors.custom_discount_rate_bp?.[0]
            if (percentError) {
              form.setError("custom_discount_percent", {
                type: "server",
                message: percentError,
              })
            }
            return
          }
          // INVOICE_NO_TAKEN has no field to show on (Invoice no is hidden): it goes to the toast.
          const field =
            hasErrorCode(error, InvoiceErrorCode.PaidAmountExceedsPayable) ||
            hasErrorCode(error, InvoiceErrorCode.DueNotAllowed)
              ? "paid_amount"
              : hasErrorCode(error, InvoiceErrorCode.DiscountReferenceNotFound)
                ? "discount_reference_id"
                : hasErrorCode(error, InvoiceErrorCode.PatientTypeInactive)
                  ? "patient_type"
                  : null
          if (field !== null) {
            form.setError(
              field,
              {
                type: "server",
                message: errorMessage(error, invoiceErrorMessages),
              },
              { shouldFocus: true }
            )
            return
          }
          toast.error(errorMessage(error, invoiceErrorMessages))
        },
      }
    )
  }

  const saveLabel =
    paymentMethod === PaymentMethod.Online
      ? "Save Invoice"
      : canPrint
        ? "Save & Print"
        : "Save bill"

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-6"
      >
        {/* DOM order is the Enter order: left column, then right, row by row. */}
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <Card>
            <CardHeader>
              <CardTitle>Patient</CardTitle>
            </CardHeader>
            <CardContent>
              <InvoicePatientFields />
            </CardContent>
          </Card>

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
              <InvoiceReferralFields />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Tests</CardTitle>
            <CardDescription>
              Amounts use the current catalog rate; the server calculates the
              bill.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <InvoiceTestItemsFields />
          </CardContent>
        </Card>

        {detailTestTypes.map((testType) => (
          <Card key={testType}>
            <CardHeader>
              <CardTitle>{testTypeLabels[testType]}</CardTitle>
            </CardHeader>
            <CardContent>{testTypeDetails[testType]}</CardContent>
          </Card>
        ))}

        <Card>
          <CardHeader>
            <CardTitle>Bill</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-start">
            <div className="flex flex-col gap-4">
              <InvoiceDiscountFields />
              <InvoiceDeliveryField />
              {/* Invoice no is hidden: the form still sends one if set, else the server numbers the bill. */}
              <RemarksField />
            </div>
            <div className="flex flex-col gap-6">
              <InvoiceTotals />
              <InvoicePaymentFields />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          {/* Stays disabled after success too: the page is on its way to the bill. */}
          <Button
            type="submit"
            disabled={createInvoice.isPending || createInvoice.isSuccess}
          >
            {createInvoice.isPending ? <Spinner /> : null}
            {saveLabel}
          </Button>
        </div>
      </Form>
    </FormProvider>
  )
}

/** A free-text note on the bill, always open (e.g. what the discount was asked for). */
function RemarksField() {
  return (
    <Controller
      name="remarks"
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor="remarks">Remarks</FieldLabel>
          <Textarea
            id="remarks"
            ref={field.ref}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            rows={2}
            maxLength={1000}
            aria-invalid={fieldState.invalid}
          />
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}
