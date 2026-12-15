import { Badge } from "@/components/ui/badge"
import {
  PaymentStatus,
  paymentStatusLabels,
} from "@/modules/shared/billing/enums"

const variants = {
  [PaymentStatus.Paid]: "success",
  [PaymentStatus.Due]: "outline",
} as const satisfies Record<PaymentStatus, string>

/** A bill's payment status; green once paid. */
export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge variant={variants[status]}>{paymentStatusLabels[status]}</Badge>
}
