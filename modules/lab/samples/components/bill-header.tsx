"use client"

import { DateTime } from "@/components/date-time"
import { ScanLookupBox } from "@/components/scan-lookup-box"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  LabSampleErrorCode,
  labSampleErrorText,
} from "@/modules/lab/samples/error-messages"
import { useFindLabSampleCollection } from "@/modules/lab/samples/queries"
import type { LabSampleCollection } from "@/modules/lab/samples/types"
import { genderLabels } from "@/modules/shared/patient/enums"

/**
 * The top of the Collection and Collected tabs: the invoice or Lab No scan box beside the loaded
 * bill's patient, stacked when the space given is narrow.
 */
export function BillHeader({
  scanRef,
  scanKey,
  invoiceNo,
  view,
  isLoading,
  onInvoiceChange,
}: {
  scanRef: React.RefObject<HTMLInputElement | null>
  /** Change it to refill the scan box with `invoiceNo`, when a bill was opened another way. */
  scanKey?: React.Key
  invoiceNo: string | null
  view: LabSampleCollection | undefined
  isLoading: boolean
  onInvoiceChange: (invoiceNo: string | null) => void
}) {
  const lookup = useFindLabSampleCollection()

  return (
    <div className="@container shrink-0">
      <div className="grid gap-3 @2xl:grid-cols-[16rem_1fr]">
        <ScanLookupBox
          key={scanKey}
          scanRef={scanRef}
          title="Work list"
          label="Invoice no or Lab No"
          lookup={lookup}
          errorText={labSampleErrorText}
          notFoundCodes={[LabSampleErrorCode.LabOrderNotFound]}
          onFound={(found) => onInvoiceChange(found.invoice.invoice_no)}
          onNotFound={() => onInvoiceChange(null)}
          initialValue={invoiceNo ?? ""}
        />
        <BillInformation view={view} isLoading={isLoading} />
      </div>
    </div>
  )
}

function BillInformation({
  view,
  isLoading,
}: {
  view: LabSampleCollection | undefined
  isLoading: boolean
}) {
  const patient = view?.patient
  const invoice = view?.invoice

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Patient information</CardTitle>
      </CardHeader>
      <CardContent className="@container">
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 @md:grid-cols-3 @2xl:grid-cols-4">
            <Info label="Invoice no" value={invoice?.invoice_no} />
            <Info
              label="Invoice date"
              value={
                invoice ? <DateTime value={invoice.billed_at} /> : undefined
              }
            />
            <Info
              label="Delivery"
              value={
                invoice?.delivery_at ? (
                  <DateTime value={invoice.delivery_at} />
                ) : undefined
              }
            />
            <Info label="Patient no" value={patient?.patient_no} />
            <Info label="Patient name" value={patient?.name} />
            <Info
              label="Age / gender"
              value={
                patient
                  ? [
                      patient.age_label,
                      patient.gender ? genderLabels[patient.gender] : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || undefined
                  : undefined
              }
            />
            <Info label="Phone mobile" value={patient?.phone} />
            <Info
              label="Ref. doc. name"
              value={invoice ? (invoice.referred_by ?? "Self") : undefined}
            />
          </dl>
        )}
      </CardContent>
    </Card>
  )
}

function Info({
  label,
  value,
}: {
  label: string
  value: React.ReactNode | null | undefined
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-medium">{value ?? "—"}</dd>
    </div>
  )
}
