"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { SyringeIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { CameraCaptureDialog } from "@/components/camera-capture-dialog"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Form } from "@/components/form"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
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
import {
  collectionItemsInput,
  withVacuetteLines,
} from "@/modules/shared/billing/invoices/api"
import { InvoiceDiscountFields } from "@/modules/shared/billing/invoices/components/invoice-discount-fields"
import { InvoiceDocumentField } from "@/modules/shared/billing/invoices/components/invoice-document-field"
import { InvoicePatientFields } from "@/modules/shared/billing/invoices/components/invoice-patient-fields"
import {
  InvoiceDeliveryField,
  InvoicePaymentFields,
} from "@/modules/shared/billing/invoices/components/invoice-payment-fields"
import { InvoiceReferralFields } from "@/modules/shared/billing/invoices/components/invoice-referral-fields"
import { InvoiceTestItemsFields } from "@/modules/shared/billing/invoices/components/invoice-test-items-fields"
import {
  InvoiceTotals,
  useInvoiceFormQuote,
} from "@/modules/shared/billing/invoices/components/invoice-totals"
import { printSavedInvoice } from "@/modules/shared/billing/invoices/components/send-invoice"
import {
  InvoiceErrorCode,
  invoiceErrorMessages,
} from "@/modules/shared/billing/invoices/error-messages"
import {
  useCollectionItems,
  useCreateInvoice,
} from "@/modules/shared/billing/invoices/queries"
import {
  defaultDeliveryAt,
  emptyInvoiceValues,
  MAX_PRESCRIPTION_PHOTOS,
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
 * Add Vacuette puts the needles and tubes the tests need on the bill (replacing those already
 * there), so the total shows them before saving. Save only checks them: when they don't match the
 * tests (`COLLECTION_ITEMS_MISMATCH`) nothing is saved and a dialog asks to add them again; it
 * never adds them itself.
 *
 * Urgent exam lines must match the bill's urgent delivery item (D001 exactly 1, D002 exactly 2,
 * D010 its range). Save is blocked with a dialog giving the reason: before sending, when the
 * server's latest quote for the form as it is now already warns about it, else when the server
 * refuses the bill (`URGENT_DELIVERY_MISMATCH`).
 *
 * Capture Prescription photographs the prescription with the webcam, 1 to
 * `MAX_PRESCRIPTION_PHOTOS` photos, which go with the bill; a photo is removed from its
 * thumbnail, on the form or in the camera dialog. Every bill needs one: Save without it sends
 * nothing and a warning dialog offers Capture Prescription, after which the user saves again.
 *
 * The page stays mounted when the user navigates away and back, so after a save the form is
 * remounted (new key), which drops every value and starts a new idempotency key. Clear does the
 * same, to start the bill over.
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
      onRestart={() => setSession((current) => current + 1)}
    />
  )
}

function InvoiceEntryForm({
  testTypeDetails,
  onRestart,
}: {
  testTypeDetails: TestTypeDetailsFields
  /** Remounts the form empty, with a new idempotency key. */
  onRestart: () => void
}) {
  const router = useRouter()
  const createInvoice = useCreateInvoice()
  const collectionItems = useCollectionItems()
  const [vacuetteMismatch, setVacuetteMismatch] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [documentMissing, setDocumentMissing] = useState(false)
  /** Why the urgent lines don't match the urgent delivery item; null while the dialog is closed. */
  const [urgentMismatch, setUrgentMismatch] = useState<string | null>(null)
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
  const { shown: quote, isCurrent: isQuoteCurrent } = useInvoiceFormQuote(
    form.control
  )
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

  function addVacuette() {
    const input = collectionItemsInput(form.getValues())
    if (input.items.length === 0) {
      toast.error("Add a test first.")
      return
    }
    collectionItems.mutate(input, {
      onSuccess: (vacuette) => {
        // The lines as they are now: a test may have been picked while this ran.
        form.setValue(
          "items",
          withVacuetteLines(form.getValues("items"), vacuette),
          { shouldDirty: true }
        )
        form.clearErrors("items")
        setVacuetteMismatch(false)
        toast.success(
          vacuette.length === 0
            ? "These tests need no needle or tube."
            : "Vacuette added. Check the total, then save."
        )
      },
      onError: (error) => {
        toast.error(errorMessage(error, invoiceErrorMessages))
      },
    })
  }

  function onSubmit(values: InvoiceValues) {
    // Not while Add Vacuette is still changing the lines (Enter in a field submits too).
    if (
      createInvoice.isPending ||
      createInvoice.isSuccess ||
      collectionItems.isPending
    ) {
      return
    }
    // The server's quote for exactly these values already says saving would be refused.
    const urgentWarning = isQuoteCurrent
      ? quote?.warnings.find(
          (warning) => warning.code === InvoiceErrorCode.UrgentDeliveryMismatch
        )
      : undefined
    if (urgentWarning) {
      setUrgentMismatch(urgentWarning.message)
      return
    }
    // The last check, once the fields are valid: the prescription photos.
    if (values.documents.length === 0) {
      setDocumentMissing(true)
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
          onRestart()
        },
        onError: (error) => {
          if (hasErrorCode(error, InvoiceErrorCode.CollectionItemsMismatch)) {
            setVacuetteMismatch(true)
            return
          }
          if (hasErrorCode(error, InvoiceErrorCode.UrgentDeliveryMismatch)) {
            setUrgentMismatch(error.message)
            return
          }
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
        // 1 inch of space below the actions, so the bottom of the form is not stuck to the screen edge.
        className="flex flex-col gap-6 pb-24"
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
            <InvoiceTestItemsFields
              actions={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    collectionItems.isPending ||
                    createInvoice.isPending ||
                    createInvoice.isSuccess
                  }
                  onClick={addVacuette}
                >
                  {collectionItems.isPending ? (
                    <Spinner />
                  ) : (
                    <SyringeIcon data-icon="inline-start" />
                  )}
                  Add Vacuette
                </Button>
              }
            />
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

        <div className="flex items-start justify-end gap-2">
          <InvoiceDocumentField
            onCapture={() => setCameraOpen(true)}
            disabled={createInvoice.isPending || createInvoice.isSuccess}
          />
          <Button
            type="button"
            variant="outline"
            size="lg"
            // Not while saving: the page is about to move on to the saved bill.
            disabled={createInvoice.isPending || createInvoice.isSuccess}
            onClick={onRestart}
          >
            Clear
          </Button>
          {/* Stays disabled after success too: the page is on its way to the bill. */}
          <Button
            type="submit"
            size="lg"
            disabled={
              createInvoice.isPending ||
              createInvoice.isSuccess ||
              collectionItems.isPending
            }
          >
            {createInvoice.isPending ? <Spinner /> : null}
            {saveLabel}
          </Button>
        </div>
      </Form>
      <ConfirmDialog
        open={vacuetteMismatch}
        onOpenChange={setVacuetteMismatch}
        title="Add the vacuette again?"
        description="The needles and tubes on this bill don't match its tests, so it was not saved. Add them again, check the total, then save."
        confirmLabel="Add Vacuette"
        pending={collectionItems.isPending}
        onConfirm={addVacuette}
      />
      <ConfirmDialog
        open={documentMissing}
        onOpenChange={setDocumentMissing}
        title="Capture the prescription first"
        description="Every bill needs a photo of its prescription, so it was not saved. Capture it, then save again."
        confirmLabel="Capture Prescription"
        onConfirm={() => {
          setDocumentMissing(false)
          setCameraOpen(true)
        }}
      />
      <AlertDialog
        open={urgentMismatch !== null}
        onOpenChange={(open) => {
          if (!open) {
            setUrgentMismatch(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Urgent delivery doesn&apos;t match
            </AlertDialogTitle>
            <AlertDialogDescription>
              {urgentMismatch} The bill was not saved. Set each test&apos;s
              delivery status, or change the urgent delivery item (D001 for 1
              urgent test, D002 for 2, D010 for more), then save again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <CameraCaptureDialog
        open={cameraOpen}
        onOpenChange={setCameraOpen}
        title="Capture prescription"
        description="Hold the prescription in front of the camera, then press Capture. Press + to take another photo, or the tick to finish."
        fileName="prescription"
        photos={form.getValues("documents")}
        maxPhotos={MAX_PRESCRIPTION_PHOTOS}
        onDone={(files) => {
          form.setValue("documents", files, { shouldDirty: true })
          form.clearErrors("documents")
        }}
      />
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
          <Input
            id="remarks"
            ref={field.ref}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            maxLength={1000}
            aria-invalid={fieldState.invalid}
          />
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}
