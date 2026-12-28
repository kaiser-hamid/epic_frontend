import { Badge } from "@/components/ui/badge"
import {
  labSampleStatusLabels,
  type LabSampleStatus,
} from "@/modules/lab/enums"

const variants: Record<
  LabSampleStatus,
  React.ComponentProps<typeof Badge>["variant"]
> = {
  not_collected: "warning",
  collected: "success",
  cancelled: "destructive",
}

export function LabSampleStatusBadge({ status }: { status: LabSampleStatus }) {
  return (
    <Badge variant={variants[status]}>{labSampleStatusLabels[status]}</Badge>
  )
}
