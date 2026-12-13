import { Badge } from "@/components/ui/badge"
import { BillingItemStatus } from "@/modules/shared/billing/enums"
import type { InvoiceItem } from "@/modules/shared/billing/invoices/types"

/** Marks a bill line Exam Cancel took off (it stays listed, out of the totals); nothing otherwise. */
export function CancelledLineBadge({ item }: { item: InvoiceItem }) {
  if (item.status !== BillingItemStatus.Cancelled) {
    return null
  }

  return (
    <Badge variant="destructive" title={item.cancellation?.reason ?? undefined}>
      Cancelled
    </Badge>
  )
}

/** Row classes for a cancelled line: muted and struck through. */
export function cancelledLineClass(item: InvoiceItem): string | undefined {
  return item.status === BillingItemStatus.Cancelled
    ? "text-muted-foreground line-through decoration-muted-foreground/60"
    : undefined
}
