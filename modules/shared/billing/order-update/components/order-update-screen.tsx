"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { HistoryIcon, ScanBarcodeIcon, XCircleIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { Controller, FormProvider, useForm } from "react-hook-form"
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
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { applyServerErrors } from "@/lib/form-errors"
import { BillingStatus } from "@/modules/shared/billing/enums"
import { StaffFields } from "@/modules/shared/billing/invoices/components/invoice-referral-fields"
import {
  InvoiceErrorCode,
  invoiceErrorText,
} from "@/modules/shared/billing/invoices/error-messages"
import {
  useFindInvoiceByNumber,
  useUpdateInvoice,
} from "@/modules/shared/billing/invoices/queries"
import type {
  Invoice,
  InvoiceChange,
} from "@/modules/shared/billing/invoices/types"
import {
  orderUpdateChanges,
  orderUpdateSchema,
  orderUpdateValues,
  takesProxyName,
  type OrderUpdateValues,
} from "@/modules/shared/billing/order-update/schemas"
import { formatPatientAge } from "@/modules/shared/patient/format"

/**
 * Billing > Order Update: scan or type an invoice no and press Enter; the bill opens with its
 * remarks, marketing staff reference and each exam's display (proxy) name to change, and its
 * change history. A proxy name shows on screens and reports only; bill prints keep the
 * catalog name.
 */
export function OrderUpdateScreen() {
  const scanRef = useRef<HTMLInputElement>(null)
  const lookup = useFindInvoiceByNumber()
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
            <CancelledAlert invoice={invoice} />
          ) : (
            <OrderUpdateForm
              key={formKey}
              invoice={invoice}
              onSaved={(saved) => {
                load(saved)
                scanRef.current?.focus()
                scanRef.current?.select()
              }}
            />
          )}
          <ChangeHistory changes={invoice.changes ?? []} invoice={invoice} />
        </>
      )}
    </div>
  )
}

function InvoiceSummary({ invoice }: { invoice: Invoice }) {
  const { patient, referral } = invoice

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <span>
            Invoice{" "}
            <Link
              href={`/billing/invoices/${invoice.id}`}
              className="underline-offset-4 hover:underline"
            >
              {invoice.invoice_no}
            </Link>
          </span>
          <span className="text-sm font-normal text-muted-foreground">
            <DateTime value={invoice.billed_at} />
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr_auto_1fr]">
          <Detail label="Patient no" value={patient?.patient_no} />
          <Detail
            label="Patient"
            value={
              patient
                ? [patient.name, formatPatientAge(patient)]
                    .filter(Boolean)
                    .join(" · ")
                : null
            }
          />
          <Detail label="Phone" value={patient?.phone} />
          <Detail label="Patient type" value={invoice.patient_type.label} />
          <Detail
            label="Referred by"
            value={referral?.is_self_referral ? "Self" : referral?.doctor?.name}
          />
          <Detail label="Payable" value={<Money paisa={invoice.amount} />} />
          <Detail label="Paid" value={<Money paisa={invoice.paid_amount} />} />
          <Detail label="Due" value={<Money paisa={invoice.due_amount} />} />
        </dl>
      </CardContent>
    </Card>
  )
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate">{value ?? "—"}</dd>
    </>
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

function OrderUpdateForm({
  invoice,
  onSaved,
}: {
  invoice: Invoice
  onSaved: (saved: Invoice) => void
}) {
  const updateInvoice = useUpdateInvoice()
  const form = useForm<OrderUpdateValues>({
    resolver: zodResolver(orderUpdateSchema),
    defaultValues: orderUpdateValues(invoice),
  })
  const lines = (invoice.items ?? []).filter((item) =>
    takesProxyName(item.kind)
  )

  function onSubmit(values: OrderUpdateValues) {
    const changes = orderUpdateChanges(invoice, values)
    if (changes === null) {
      toast.info("Nothing changed")
      return
    }
    updateInvoice.mutate(
      { id: invoice.id, ...changes, reason: values.reason },
      {
        onSuccess: (saved) => {
          toast.success(`Invoice ${saved.invoice_no} updated`)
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

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <Card>
          <CardHeader>
            <CardTitle>Invoice information</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <TextControl name="remarks" label="Remarks" />
            <StaffFields
              name="referred_by_staff_id"
              title="Referred by employee (marketing)"
              initial={invoice.referral?.referred_by_staff ?? null}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Exams</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              A display name replaces the exam&apos;s name for this invoice on
              screens and in reports; the catalog name stays unchanged and is
              still printed. Leave it empty to show the catalog name.
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">Sl</TableHead>
                  <TableHead>Exam ID</TableHead>
                  <TableHead>Exam name</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead className="w-2/5">Display name</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map((item, index) => (
                  <TableRow key={item.id}>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {index + 1}
                    </TableCell>
                    <TableCell>{item.code}</TableCell>
                    <TableCell>{item.catalog_name}</TableCell>
                    <TableCell>{item.department_name ?? "—"}</TableCell>
                    <TableCell>
                      <Controller
                        control={form.control}
                        name={`items.${index}.proxy_name`}
                        render={({ field, fieldState }) => (
                          <>
                            <Input
                              id={field.name}
                              ref={field.ref}
                              value={field.value}
                              onChange={field.onChange}
                              onBlur={field.onBlur}
                              placeholder={item.catalog_name}
                              maxLength={255}
                              aria-label={`Display name of ${item.catalog_name ?? "exam"}`}
                              aria-invalid={fieldState.invalid}
                            />
                            <FieldError errors={[fieldState.error]} />
                          </>
                        )}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <TextControl
              name="reason"
              label="Reason (optional)"
              className="flex-1"
            />
            <Button type="submit" disabled={updateInvoice.isPending}>
              {updateInvoice.isPending ? <Spinner /> : null}
              Save
            </Button>
          </CardContent>
        </Card>
      </Form>
    </FormProvider>
  )
}

function ChangeHistory({
  changes,
  invoice,
}: {
  changes: InvoiceChange[]
  invoice: Invoice
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HistoryIcon className="size-4" />
          Change history
        </CardTitle>
      </CardHeader>
      <CardContent>
        {changes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No change since the invoice was saved.
          </p>
        ) : (
          <ol className="flex flex-col divide-y">
            {changes.map((change) => (
              <li key={change.id} className="flex flex-col gap-1 py-3 text-sm">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{change.label}</span>
                  <span className="text-muted-foreground">
                    <DateTime value={change.created_at} />
                    {change.created_by ? ` by ${change.created_by.name}` : ""}
                  </span>
                </p>
                <ul className="list-disc pl-5 text-ink-body">
                  {changeLines(change, invoice).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                {change.reason ? (
                  <p className="text-muted-foreground">
                    Reason: {change.reason}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}

const shown = (value: string | null | undefined) =>
  value ? `“${value}”` : "none"

/** One line per field the change touched, old → new. */
function changeLines(change: InvoiceChange, invoice: Invoice): string[] {
  const { old: before, new: after } = change.details
  const lines: string[] = []

  if (after.remarks !== undefined) {
    lines.push(`Remarks: ${shown(before.remarks)} → ${shown(after.remarks)}`)
  }
  if (after.referred_by_staff_id !== undefined) {
    const current = invoice.referral?.referred_by_staff
    lines.push(
      after.referred_by_staff_id === null
        ? "Marketing staff removed"
        : after.referred_by_staff_id === current?.id
          ? `Marketing staff set to ${current.name}`
          : "Marketing staff changed"
    )
  }
  for (const item of after.items ?? []) {
    const old = before.items?.find((line) => line.id === item.id)
    lines.push(
      `${item.catalog_name} display name: ${shown(old?.proxy_name)} → ${shown(item.proxy_name)}`
    )
  }

  return lines
}
