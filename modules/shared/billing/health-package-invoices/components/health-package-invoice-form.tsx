"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { PackageIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { CameraCaptureDialog } from "@/components/camera-capture-dialog"
import { Form } from "@/components/form"
import { Money } from "@/components/money"
import { PageLoader } from "@/components/page-loader"
import { RequiredMark } from "@/components/required-mark"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage, hasErrorCode } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { cn } from "@/lib/utils"
import { PaymentMethod } from "@/modules/shared/billing/enums"
import { HealthPackagePicker } from "@/modules/shared/billing/health-package-invoices/components/health-package-picker"
import {
  useBillableHealthPackages,
  useCreateHealthPackageInvoice,
  useHealthPackageInvoiceDefaults,
} from "@/modules/shared/billing/health-package-invoices/queries"
import {
  emptyHealthPackageInvoiceValues,
  healthPackageInvoiceSchema,
  packageDeliveryAt,
  type HealthPackageInvoiceValues,
} from "@/modules/shared/billing/health-package-invoices/schemas"
import { HealthPackageLines } from "@/modules/shared/billing/health-packages/components/health-package-view-dialog"
import type { HealthPackage } from "@/modules/shared/billing/health-packages/types"
import { billOptionsGridClass } from "@/modules/shared/billing/invoices/components/bill-options-layout"
import { InvoiceDocumentField } from "@/modules/shared/billing/invoices/components/invoice-document-field"
import { RemarksField } from "@/modules/shared/billing/invoices/components/invoice-form"
import { InvoicePatientFields } from "@/modules/shared/billing/invoices/components/invoice-patient-fields"
import {
  InvoiceDeliveryField,
  InvoicePaymentMethodField,
  PaymentAmountFields,
} from "@/modules/shared/billing/invoices/components/invoice-payment-fields"
import { InvoiceReferralFields } from "@/modules/shared/billing/invoices/components/invoice-referral-fields"
import { printSavedInvoice } from "@/modules/shared/billing/invoices/components/send-invoice"
import {
  InvoiceErrorCode,
  invoiceErrorMessages,
} from "@/modules/shared/billing/invoices/error-messages"
import { MAX_PRESCRIPTION_PHOTOS } from "@/modules/shared/billing/invoices/schemas"
import type { Doctor } from "@/modules/shared/doctor/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan, useCanAny } from "@/modules/shared/rbac/use-can"

/**
 * Health Package Entry. The cashier picks a package (only those for the patient's gender); its
 * exams, needles and tubes are billed as Marketing set them up, at today's rates, and the patient
 * pays exactly the package price: the difference is the discount, worked out by the server. No
 * line, patient type or discount can be changed here.
 *
 * The referral starts with the configured default doctor (editable); the staff reference is the
 * marketing staff member, optional. Delivery starts at the package's hours from now (editable).
 * Prescription photos are optional. Save & Print saves, prints for those who may, and clears the
 * form for the next bill, as New Invoice Entry does.
 */
export function HealthPackageInvoiceForm() {
  const defaults = useHealthPackageInvoiceDefaults()
  const [session, setSession] = useState(0)

  // The form starts with the default doctor, so it waits for it (an error just starts without).
  if (defaults.isPending) {
    return <PageLoader className="min-h-64" />
  }

  return (
    <HealthPackageEntryForm
      key={session}
      defaultDoctor={defaults.data?.doctor ?? null}
      onRestart={() => setSession((current) => current + 1)}
    />
  )
}

function HealthPackageEntryForm({
  defaultDoctor,
  onRestart,
}: {
  defaultDoctor: Doctor | null
  /** Remounts the form empty, with a new idempotency key. */
  onRestart: () => void
}) {
  const router = useRouter()
  const createInvoice = useCreateHealthPackageInvoice()
  const [cameraOpen, setCameraOpen] = useState(false)
  const canPrint = useCan(SharedPermission.BillingPrint)
  const canAddDoctor = useCanAny([
    SharedPermission.DoctorCreate,
    SharedPermission.BillingCreate,
  ])
  // One per form session: a double click or a retry after a lost response returns the same bill.
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const [initialReferral] = useState(() => ({
    is_self_referral: false,
    doctor: defaultDoctor,
  }))

  const form = useForm<HealthPackageInvoiceValues>({
    resolver: zodResolver(healthPackageInvoiceSchema),
    defaultValues: {
      ...emptyHealthPackageInvoiceValues,
      referral: { is_self_referral: false, doctor_id: defaultDoctor?.id },
    },
  })
  const [gender, packageId, paid] = useWatch({
    control: form.control,
    name: ["patient.gender", "health_package_id", "paid_amount"],
  })
  const packages = useBillableHealthPackages(gender || null)
  const selected = packages.data?.find((pkg) => pkg.id === packageId)
  const busy = createInvoice.isPending || createInvoice.isSuccess

  // A package not offered for the patient's gender (it changed, or a found patient) is dropped.
  useEffect(() => {
    if (packages.data && packageId !== undefined && selected === undefined) {
      form.setValue("health_package_id", undefined as unknown as number)
    }
  }, [packages.data, packageId, selected, form])

  function pickPackage(pkg: HealthPackage) {
    form.setValue("health_package_id", pkg.id, { shouldDirty: true })
    form.clearErrors("health_package_id")
    form.setValue("delivery_at", packageDeliveryAt(pkg.delivery_hours), {
      shouldDirty: true,
    })
  }

  function onSubmit(values: HealthPackageInvoiceValues) {
    if (busy) {
      return
    }
    createInvoice.mutate(
      { values, idempotencyKey },
      {
        onSuccess: (record) => {
          const openBill = () => router.push(`/billing/invoices/${record.id}`)
          toast.success(`Bill ${record.invoice_no} saved`, {
            action: { label: "Open bill", onClick: openBill },
          })
          if (canPrint) {
            // Keeps running while the next bill is entered; reports through toasts.
            void printSavedInvoice(record.id, record.invoice_no, openBill)
          }
          onRestart()
        },
        onError: (error) => {
          if (hasErrorCode(error, InvoiceErrorCode.HealthPackageNotBillable)) {
            // The server says why; the list is reloaded to show the package's state now.
            void packages.refetch()
            form.setError(
              "health_package_id",
              { type: "server", message: error.message },
              { shouldFocus: true }
            )
            return
          }
          if (applyServerErrors(error, form.setError)) {
            return
          }
          if (hasErrorCode(error, InvoiceErrorCode.PaidAmountExceedsPayable)) {
            form.setError(
              "paid_amount",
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

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex density-compact flex-col gap-2"
      >
        <div className="grid gap-2 lg:grid-cols-[4fr_3fr] lg:items-start">
          <Card>
            <CardContent>
              <InvoicePatientFields />
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <InvoiceReferralFields
                initial={initialReferral}
                canAddDoctor={canAddDoctor}
              />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="flex flex-col gap-3">
            <Controller
              name="health_package_id"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field
                  data-invalid={fieldState.invalid}
                  orientation="horizontal"
                  className="items-start"
                >
                  <FieldLabel
                    htmlFor="health_package_id"
                    className="mt-1.5 w-28 shrink-0"
                  >
                    Health package
                    <RequiredMark />
                  </FieldLabel>
                  <div className="flex w-full max-w-md flex-col gap-1">
                    <HealthPackagePicker
                      id="health_package_id"
                      packages={packages.data ?? []}
                      loading={packages.isPending}
                      value={field.value}
                      onChange={pickPackage}
                      onBlur={field.onBlur}
                      invalid={fieldState.invalid}
                      disabled={busy}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </div>
                </Field>
              )}
            />
            {selected ? (
              <HealthPackageLines record={selected} />
            ) : (
              <div className="flex items-center gap-2 rounded-md border border-dashed p-6 text-sm text-muted-foreground">
                <PackageIcon className="size-4" />
                Pick a package to see its exams, needles and tubes.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-4 lg:grid-cols-[auto_minmax(0,22rem)] lg:items-start lg:justify-between">
            <div className={billOptionsGridClass}>
              <InvoiceDeliveryField />
              <RemarksField />
              <InvoicePaymentMethodField />
            </div>
            <div className="flex flex-col gap-3">
              <PackageTotals pkg={selected} paid={paid} />
              <PackagePaymentFields pkg={selected} />
            </div>
          </CardContent>
        </Card>

        <div className="flex items-start justify-end gap-2">
          <InvoiceDocumentField
            onCapture={() => setCameraOpen(true)}
            disabled={busy}
          />
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={busy}
            onClick={onRestart}
          >
            Clear
          </Button>
          <Button type="submit" size="lg" disabled={busy}>
            {createInvoice.isPending ? <Spinner /> : null}
            {canPrint ? "Save & Print" : "Save bill"}
          </Button>
        </div>
      </Form>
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

/**
 * The package's items at today's rates, the discount down to its price, the price as the
 * payable, and what stays due after the paid amount. The server bills the same on save.
 */
function PackageTotals({
  pkg,
  paid,
}: {
  pkg: HealthPackage | undefined
  paid: number | undefined
}) {
  const payable = pkg?.package_price
  const due =
    payable === undefined || paid === undefined
      ? undefined
      : payable - paid * 100
  const isOwed = due !== undefined && due > 0

  return (
    <dl className="ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm">
      <dt className="text-muted-foreground">Subtotal</dt>
      <dd className="text-right">
        <Money paisa={pkg?.totals.total_amount ?? 0} />
      </dd>
      <dt className="text-muted-foreground">Package discount</dt>
      <dd className="text-right">
        − <Money paisa={pkg?.totals.discount_amount ?? 0} />
      </dd>
      <dt className="border-t pt-1.5 font-medium">Payable</dt>
      <dd className="border-t pt-1.5 text-right text-base font-semibold">
        <Money paisa={payable ?? 0} />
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
        <Money paisa={due ?? 0} />
      </dd>
    </dl>
  )
}

/** Paid, Given and Change; Paid follows the package price until typed in. */
function PackagePaymentFields({ pkg }: { pkg: HealthPackage | undefined }) {
  const method = useWatch<HealthPackageInvoiceValues, "payment_method">({
    name: "payment_method",
  })

  return (
    <PaymentAmountFields
      isOther={method === PaymentMethod.Other}
      payable={
        pkg === undefined ? undefined : Math.floor(pkg.package_price / 100)
      }
    />
  )
}
