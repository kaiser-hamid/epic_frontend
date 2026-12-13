import { z } from "zod"

import { text } from "@/lib/form-schemas"
import type { UpdateInvoiceInput } from "@/modules/shared/billing/invoices/api"
import { BillingItemStatus } from "@/modules/shared/billing/enums"
import type {
  Invoice,
  InvoiceItem,
} from "@/modules/shared/billing/invoices/types"
import { TestItemKind } from "@/modules/shared/test-catalog/enums"

/**
 * Order Update: the bill's remarks, the marketing staff reference and each exam's display
 * (proxy) name. Field paths match the API, so `VALIDATION_FAILED` errors land on them.
 */
export const orderUpdateSchema = z.object({
  remarks: text(1000),
  referred_by_staff_id: z.number().int().optional(),
  items: z.array(z.object({ id: z.number().int(), proxy_name: text(255) })),
  reason: text(500),
})

export type OrderUpdateValues = z.infer<typeof orderUpdateSchema>

/**
 * Active exam and service lines take a display name; needles, tubes, urgent charges and lines
 * Exam Cancel took off don't.
 */
export function takesProxyName(item: InvoiceItem): boolean {
  return (
    item.status === BillingItemStatus.Active &&
    (item.kind === TestItemKind.Exam || item.kind === TestItemKind.Service)
  )
}

/** The form as the bill stands now; the reason always starts empty. */
export function orderUpdateValues(invoice: Invoice): OrderUpdateValues {
  return {
    remarks: invoice.remarks ?? "",
    referred_by_staff_id: invoice.referral?.referred_by_staff?.id,
    items: (invoice.items ?? [])
      .filter(takesProxyName)
      .map((item) => ({ id: item.id, proxy_name: item.proxy_name ?? "" })),
    reason: "",
  }
}

export type OrderUpdateChanges = Omit<UpdateInvoiceInput, "id" | "reason">

/**
 * What the form changed against the bill, as `PATCH /invoices/{id}` takes it: the remarks and
 * staff only when they differ (no staff is sent as null), and only the lines whose display name
 * changed. Null when nothing changed.
 */
export function orderUpdateChanges(
  invoice: Invoice,
  values: OrderUpdateValues
): OrderUpdateChanges | null {
  const saved = orderUpdateValues(invoice)
  const changes: OrderUpdateChanges = {}

  if (values.remarks.trim() !== saved.remarks.trim()) {
    changes.remarks = values.remarks
  }
  if (values.referred_by_staff_id !== saved.referred_by_staff_id) {
    changes.referred_by_staff_id = values.referred_by_staff_id ?? null
  }
  const savedNames = new Map(
    saved.items.map((item) => [item.id, item.proxy_name.trim()])
  )
  const renamed = values.items.filter(
    (item) => savedNames.get(item.id) !== item.proxy_name.trim()
  )
  if (renamed.length > 0) {
    changes.items = renamed
  }

  return Object.keys(changes).length > 0 ? changes : null
}
