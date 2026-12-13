"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { ScanBarcodeIcon, XCircleIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Controller, FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { DateTime } from "@/components/date-time"
import { Form } from "@/components/form"
import { TextControl } from "@/components/form-controls"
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
import { InvoiceChangeHistory } from "@/modules/shared/billing/invoices/components/invoice-change-history"
import { InvoiceSummary } from "@/modules/shared/billing/invoices/components/invoice-summary"
import { StaffFields } from "@/modules/shared/billing/invoices/components/invoice-referral-fields"
import {
  InvoiceErrorCode,
  invoiceErrorText,
} from "@/modules/shared/billing/invoices/error-messages"
import {
  useFindInvoiceByNumber,
  useUpdateInvoice,
} from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import {
  orderUpdateChanges,
  orderUpdateSchema,
  orderUpdateValues,
  takesProxyName,
  type OrderUpdateValues,
} from "@/modules/shared/billing/order-update/schemas"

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
          <InvoiceChangeHistory
            changes={invoice.changes ?? []}
            invoice={invoice}
          />
        </>
      )}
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
