"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Building2Icon, TriangleAlertIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { FormProvider, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { CameraCaptureDialog } from "@/components/camera-capture-dialog"
import { Form } from "@/components/form"
import { Money } from "@/components/money"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage, hasErrorCode } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { CheckupEmployeeFields } from "@/modules/shared/billing/corporate-checkup-invoices/components/checkup-employee-fields"
import {
  useCheckupEmployee,
  useCreateCorporateCheckupInvoice,
  useRefreshCheckupEmployees,
} from "@/modules/shared/billing/corporate-checkup-invoices/queries"
import {
  corporateCheckupInvoiceSchema,
  emptyCorporateCheckupInvoiceValues,
  type CorporateCheckupInvoiceValues,
} from "@/modules/shared/billing/corporate-checkup-invoices/schemas"
import type { CheckupEmployee } from "@/modules/shared/billing/corporate-checkup-invoices/types"
import { packageDeliveryAt } from "@/modules/shared/billing/health-package-invoices/schemas"
import { HealthPackageLines } from "@/modules/shared/billing/health-packages/components/health-package-view-dialog"
import { billOptionsGridClass } from "@/modules/shared/billing/invoices/components/bill-options-layout"
import { InvoiceDocumentField } from "@/modules/shared/billing/invoices/components/invoice-document-field"
import { RemarksField } from "@/modules/shared/billing/invoices/components/invoice-form"
import { InvoiceDeliveryField } from "@/modules/shared/billing/invoices/components/invoice-payment-fields"
import { InvoiceReferralFields } from "@/modules/shared/billing/invoices/components/invoice-referral-fields"
import { printSavedInvoice } from "@/modules/shared/billing/invoices/components/send-invoice"
import {
  InvoiceErrorCode,
  invoiceErrorMessages,
} from "@/modules/shared/billing/invoices/error-messages"
import { MAX_PRESCRIPTION_PHOTOS } from "@/modules/shared/billing/invoices/schemas"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan, useCanAny } from "@/modules/shared/rbac/use-can"

/**
 * Corp. Pre-health Entry. The cashier picks the company and finds the employee; their details
 * (with the company's address) fill the patient section read-only, and their exam group's exams,
 * needles and tubes are billed as Marketing set them up, at today's rates, for the group's fixed
 * price: the difference is the discount, worked out by the server. Nothing is paid here: the whole
 * bill stays due to the company. One checkup per employee: one already billed is listed but can't
 * be picked, and the server refuses a second bill.
 *
 * The referral starts as Self (the cashier may pick a doctor) and has no marketing staff.
 * Delivery starts at the group's hours from now (editable). Prescription photos are optional.
 * Save & Print saves, prints for those who may, and clears the form for the next employee.
 */
export function CorporateCheckupInvoiceForm() {
  const [session, setSession] = useState(0)

  return (
    <CorporateCheckupEntryForm
      key={session}
      onRestart={() => setSession((current) => current + 1)}
    />
  )
}

function CorporateCheckupEntryForm({
  onRestart,
}: {
  /** Remounts the form empty, with a new idempotency key. */
  onRestart: () => void
}) {
  const router = useRouter()
  const createInvoice = useCreateCorporateCheckupInvoice()
  const refreshEmployees = useRefreshCheckupEmployees()
  const [cameraOpen, setCameraOpen] = useState(false)
  const canPrint = useCan(SharedPermission.BillingPrint)
  const canAddDoctor = useCanAny([
    SharedPermission.DoctorCreate,
    SharedPermission.BillingCreate,
  ])
  // One per form session: a double click or a retry after a lost response returns the same bill.
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const form = useForm<CorporateCheckupInvoiceValues>({
    resolver: zodResolver(corporateCheckupInvoiceSchema),
    defaultValues: emptyCorporateCheckupInvoiceValues,
  })
  const employeeId = useWatch({
    control: form.control,
    name: "corporate_employee_id",
  })
  const employeeQuery = useCheckupEmployee(employeeId)
  const employee =
    employeeId !== undefined && employeeQuery.data?.id === employeeId
      ? employeeQuery.data
      : undefined
  const busy = createInvoice.isPending || createInvoice.isSuccess

  // Delivery starts at the group's hours from now, once per picked employee.
  const deliveryFor = useRef<number | null>(null)
  useEffect(() => {
    if (employee && deliveryFor.current !== employee.id) {
      deliveryFor.current = employee.id
      form.setValue(
        "delivery_at",
        packageDeliveryAt(employee.group.delivery_hours),
        { shouldDirty: true }
      )
    }
  }, [employee, form])

  function refuse(message: string) {
    void refreshEmployees()
    form.setError(
      "corporate_employee_id",
      { type: "server", message },
      { shouldFocus: true }
    )
  }

  function onSubmit(values: CorporateCheckupInvoiceValues) {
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
          // The server says why (the bill already taken, the employee or group inactive).
          if (
            hasErrorCode(
              error,
              InvoiceErrorCode.CorporateCheckupAlreadyTaken
            ) ||
            hasErrorCode(error, InvoiceErrorCode.CorporateCheckupNotBillable)
          ) {
            refuse(error.message)
            return
          }
          if (applyServerErrors(error, form.setError)) {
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
              <CheckupEmployeeFields
                employee={employee}
                loading={employeeQuery.isFetching && employee === undefined}
                disabled={busy}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <InvoiceReferralFields
                showStaff={false}
                canAddDoctor={canAddDoctor}
              />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="flex flex-col gap-3">
            <GroupLines employee={employee} />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-4 lg:grid-cols-[auto_minmax(0,22rem)] lg:items-start lg:justify-between">
            <div className={billOptionsGridClass}>
              <InvoiceDeliveryField />
              <RemarksField />
            </div>
            <CheckupTotals employee={employee} />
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
 * The employee's exam group: its name and delivery hours over its exams, needles and tubes. A
 * group that can't be billed today (inactive, an item deactivated, its price above today's total)
 * is flagged: the server refuses the bill until Marketing fixes it.
 */
function GroupLines({ employee }: { employee: CheckupEmployee | undefined }) {
  if (!employee) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-dashed p-6 text-sm text-muted-foreground">
        <Building2Icon className="size-4" />
        Find the employee to see their exam group&apos;s exams, needles and
        tubes.
      </div>
    )
  }

  const group = employee.group

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-base font-semibold">{group.name}</h2>
        <span className="text-sm text-muted-foreground">
          {employee.corporate.name} · delivery in {group.delivery_hours}h
        </span>
      </div>
      {group.is_billable ? null : (
        <p className="flex items-center gap-2 text-sm text-destructive">
          <TriangleAlertIcon className="size-4 shrink-0" />
          This exam group can&apos;t be billed today (inactive, an item
          deactivated, or its price above today&apos;s total). Ask Marketing to
          check it.
        </p>
      )}
      <HealthPackageLines record={group} />
    </>
  )
}

/**
 * The group's items at today's rates, the discount down to its price, the price as the payable,
 * all of it due to the company. The server bills the same on save.
 */
function CheckupTotals({
  employee,
}: {
  employee: CheckupEmployee | undefined
}) {
  const group = employee?.group

  return (
    <div className="flex flex-col gap-2">
      <dl className="ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">Subtotal</dt>
        <dd className="text-right">
          <Money paisa={group?.totals.total_amount ?? 0} />
        </dd>
        <dt className="text-muted-foreground">Group discount</dt>
        <dd className="text-right">
          − <Money paisa={group?.totals.discount_amount ?? 0} />
        </dd>
        <dt className="border-t pt-1.5 font-medium">Payable</dt>
        <dd className="border-t pt-1.5 text-right text-base font-semibold">
          <Money paisa={group?.package_price ?? 0} />
        </dd>
        <dt className="text-muted-foreground">Paid</dt>
        <dd className="text-right">
          <Money paisa={0} />
        </dd>
        <dt className="border-t pt-1.5 font-medium">Due (company)</dt>
        <dd className="border-t pt-1.5 text-right font-semibold">
          <Money paisa={group?.package_price ?? 0} />
        </dd>
      </dl>
      <p className="ml-auto max-w-xs text-right text-xs text-muted-foreground">
        {employee
          ? `Billed to ${employee.corporate.name}: nothing is paid at the counter.`
          : "Billed to the company: nothing is paid at the counter."}
      </p>
    </div>
  )
}
