import { Badge } from "@/components/ui/badge"
import {
  PaymentMethod,
  paymentMethodLabels,
} from "@/modules/shared/billing/enums"

const variants = {
  [PaymentMethod.Cash]: "success",
  [PaymentMethod.Online]: "info",
} as const satisfies Record<PaymentMethod, string>

/** How a bill is paid: Cash in green, Online Payment in blue (as on the bill form). */
export function PaymentMethodBadge({ method }: { method: PaymentMethod }) {
  return <Badge variant={variants[method]}>{paymentMethodLabels[method]}</Badge>
}
