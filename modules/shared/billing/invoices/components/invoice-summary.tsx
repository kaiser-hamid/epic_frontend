"use client"

import Link from "next/link"

import { DateTime } from "@/components/date-time"
import { Money } from "@/components/money"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import { formatPatientAge } from "@/modules/shared/patient/format"

/**
 * The bill a post-order form found (Order Update, Due Collection, Order Cancel): invoice no (links
 * to the bill page), patient, patient type, referral, and what is payable, paid and due, plus the
 * refund due when the patient is owed money back (a cancelled bill).
 */
export function InvoiceSummary({ invoice }: { invoice: Invoice }) {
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
          {invoice.corporate_checkup ? (
            <Detail
              label="Corporate"
              value={invoice.corporate_checkup.corporate_name}
            />
          ) : null}
          {invoice.health_package ? (
            <Detail
              label="Health package"
              value={invoice.health_package.name}
            />
          ) : null}
          <Detail
            label="Referred by"
            value={referral?.is_self_referral ? "Self" : referral?.doctor?.name}
          />
          <Detail label="Payable" value={<Money paisa={invoice.amount} />} />
          <Detail label="Paid" value={<Money paisa={invoice.paid_amount} />} />
          <Detail label="Due" value={<Money paisa={invoice.due_amount} />} />
          {invoice.refund_due_amount > 0 ? (
            <Detail
              label="Refund due"
              value={<Money paisa={invoice.refund_due_amount} />}
            />
          ) : null}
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
