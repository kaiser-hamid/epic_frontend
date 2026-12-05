import { Badge } from "@/components/ui/badge"
import {
  DiscountApprovalStatus,
  discountApprovalStatusLabels,
} from "@/modules/shared/billing/enums"

const variants = {
  [DiscountApprovalStatus.NotRequired]: "outline",
  [DiscountApprovalStatus.Pending]: "warning",
  [DiscountApprovalStatus.Approved]: "success",
  [DiscountApprovalStatus.Rejected]: "destructive",
} as const satisfies Record<DiscountApprovalStatus, string>

/** Where a discount needing approval stands; amber while pending. */
export function DiscountApprovalBadge({
  status,
}: {
  status: DiscountApprovalStatus
}) {
  return (
    <Badge variant={variants[status]}>
      {discountApprovalStatusLabels[status]}
    </Badge>
  )
}
