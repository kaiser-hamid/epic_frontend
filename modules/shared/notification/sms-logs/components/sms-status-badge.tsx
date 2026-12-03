import { Badge } from "@/components/ui/badge"
import { SmsStatus, smsStatusLabels } from "@/modules/shared/notification/enums"

const variants = {
  [SmsStatus.Queued]: "info",
  [SmsStatus.Sent]: "success",
  [SmsStatus.Failed]: "destructive",
} as const satisfies Record<SmsStatus, string>

/** An SMS's status; green once the provider accepted it. */
export function SmsStatusBadge({ status }: { status: SmsStatus }) {
  return <Badge variant={variants[status]}>{smsStatusLabels[status]}</Badge>
}
