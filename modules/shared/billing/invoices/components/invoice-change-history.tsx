"use client"

import { HistoryIcon } from "lucide-react"

import { DateTime } from "@/components/date-time"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatTaka } from "@/lib/format"
import {
  DiscountApprovalStatus,
  discountApprovalStatusLabels,
  InvoiceChangeKind,
} from "@/modules/shared/billing/enums"
import { printInvoiceChange } from "@/modules/shared/billing/exam-add/api"
import { ReprintButton } from "@/modules/shared/billing/invoices/components/reprint-button"
import type {
  Invoice,
  InvoiceChange,
} from "@/modules/shared/billing/invoices/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"

/**
 * A bill's post-order changes, newest first (Order Update, Order Cancel, Exam Cancel): what each changed, who
 * made it, when and why. `reprint` (the bill page) adds a Reprint of the copy an Exam Add or a
 * Post Order Discount handed over.
 */
export function InvoiceChangeHistory({
  changes,
  invoice,
  reprint = false,
}: {
  changes: InvoiceChange[]
  invoice: Invoice
  reprint?: boolean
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
                  {reprint ? (
                    <span className="ml-auto">
                      <ChangeReprint change={change} invoice={invoice} />
                    </span>
                  ) : null}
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

/**
 * The copy a change handed over (Exam Add: the Customer Copy and the added exams' slips; Post Order
 * Discount: the Customer Copy): whoever may print the bill, or make that change.
 */
function ChangeReprint({
  change,
  invoice,
}: {
  change: InvoiceChange
  invoice: Invoice
}) {
  const canPrint = useCan(SharedPermission.BillingPrint)
  const canAddItems = useCan(SharedPermission.BillingItemAdd)
  const canChangeDiscount = useCan(SharedPermission.BillingDiscountChange)
  const allowed =
    (change.kind === InvoiceChangeKind.ItemsAdded &&
      (canPrint || canAddItems)) ||
    (change.kind === InvoiceChangeKind.DiscountChanged &&
      (canPrint || canChangeDiscount))

  if (!allowed) {
    return null
  }

  return (
    <ReprintButton
      label={`${change.label} copy`}
      invoiceNo={invoice.invoice_no}
      print={(reprintReason) =>
        printInvoiceChange({
          invoiceId: invoice.id,
          changeId: change.id,
          reprintReason,
        })
      }
    />
  )
}

const shown = (value: string | null | undefined) =>
  value ? `“${value}”` : "none"

const doctorText = (
  doctor: { code: string; name: string } | null | undefined
) => (doctor ? `${doctor.code} ${doctor.name}` : "none")

/** One line per field the change touched, old → new. */
function changeLines(change: InvoiceChange, invoice: Invoice): string[] {
  const { old: before, new: after } = change.details
  const lines: string[] = []

  if (change.kind === InvoiceChangeKind.OrderCancelled) {
    lines.push("Whole order cancelled")
    if (after.refund_due_amount) {
      lines.push(`Refund due: ${formatTaka(after.refund_due_amount)}`)
    }
    return lines
  }

  if (change.kind === InvoiceChangeKind.ItemsAdded) {
    for (const item of after.added_items ?? []) {
      lines.push(
        `Added ${item.code} ${item.name} (${formatTaka(item.net_amount)})`
      )
    }
    if (before.amount !== undefined && after.amount !== undefined) {
      lines.push(
        `Payable: ${formatTaka(before.amount)} → ${formatTaka(after.amount)}`
      )
    }
    if (after.paid_now) {
      lines.push(`Paid now: ${formatTaka(after.paid_now)}`)
    }
    const approval = change.approval
    if (approval) {
      lines.push(
        approval.status === DiscountApprovalStatus.Pending
          ? `Discount ${formatTaka(approval.requested_amount ?? 0)} waiting for approval`
          : `Discount ${discountApprovalStatusLabels[approval.status].toLowerCase()}: ${formatTaka(approval.approved_amount ?? 0)}${approval.decision_remark ? ` (${approval.decision_remark})` : ""}`
      )
    }
    return lines
  }

  if (change.kind === InvoiceChangeKind.ReferralChanged) {
    const referrer = (values: typeof before) =>
      values.is_self_referral ? "Self" : doctorText(values.doctor)
    if (referrer(before) !== referrer(after)) {
      lines.push(`Referring doctor: ${referrer(before)} → ${referrer(after)}`)
    }
    if (doctorText(before.second_doctor) !== doctorText(after.second_doctor)) {
      lines.push(
        `Second doctor: ${doctorText(before.second_doctor)} → ${doctorText(after.second_doctor)}`
      )
    }
    return lines
  }

  if (change.kind === InvoiceChangeKind.DiscountChanged) {
    const rate = after.extra_discount_rate_bp
    lines.push(
      `Extra discount: ${formatTaka(before.extra_discount_amount ?? 0)} → ${formatTaka(after.extra_discount_amount ?? 0)}${rate ? ` (${rate / 100}% of the bill)` : ""}`
    )
    if (before.amount !== undefined && after.amount !== undefined) {
      lines.push(
        `Payable: ${formatTaka(before.amount)} → ${formatTaka(after.amount)}`
      )
    }
    return lines
  }

  if (change.kind === InvoiceChangeKind.ItemsCancelled) {
    for (const item of after.cancelled_items ?? []) {
      lines.push(
        `Cancelled ${item.code} ${item.name} (${formatTaka(item.net_amount)})`
      )
    }
    if (before.amount !== undefined && after.amount !== undefined) {
      lines.push(
        `Payable: ${formatTaka(before.amount)} → ${formatTaka(after.amount)}`
      )
    }
    if (after.refund_due_amount) {
      lines.push(`Refund due: ${formatTaka(after.refund_due_amount)}`)
    }
    return lines
  }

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
