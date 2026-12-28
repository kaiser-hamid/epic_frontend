import { PrinterIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { LabSampleStatus } from "@/modules/lab/enums"
import {
  CollectionTableCard,
  collectionTableHeader,
} from "@/modules/lab/samples/components/collection-table-card"
import { LabSampleStatusBadge } from "@/modules/lab/samples/components/lab-sample-status-badge"
import { tubeLabel } from "@/modules/lab/samples/format"
import type { CollectionSample } from "@/modules/lab/samples/types"

/** When and by whom a tube was collected; undefined while it is pending. */
function collectedText(sample: CollectionSample): string | undefined {
  if (!sample.collected_at) {
    return undefined
  }
  return [formatDateTime(sample.collected_at), sample.collected_by?.name]
    .filter(Boolean)
    .join(" · ")
}

/**
 * The bill's tubes, one row per LAB No (first draw first): tick pending ones to collect and print
 * labels. When a tube was collected and by whom shows beside its status on a wide screen, else on
 * hover.
 */
export function LabItemsTable({
  samples,
  canCollect,
  ticked,
  allTicked,
  onTickedChange,
  onAllTickedChange,
  canPrint,
  printDisabled,
  onPrint,
  actions,
}: {
  samples: CollectionSample[]
  canCollect: boolean
  ticked: ReadonlySet<number>
  allTicked: boolean | "indeterminate"
  onTickedChange: (sampleId: number, checked: boolean) => void
  onAllTickedChange: (checked: boolean) => void
  canPrint: boolean
  printDisabled: boolean
  onPrint: (sample: CollectionSample) => void
  actions?: React.ReactNode
}) {
  const hasPending = samples.some(
    (sample) => sample.status === LabSampleStatus.Pending
  )

  return (
    <CollectionTableCard
      title={`Lab Items (${samples.length})`}
      actions={actions}
    >
      <Table>
        <TableHeader className={collectionTableHeader}>
          <TableRow>
            {canCollect ? (
              <TableHead>
                <Checkbox
                  checked={allTicked}
                  disabled={!hasPending}
                  onCheckedChange={(checked) =>
                    onAllTickedChange(checked === true)
                  }
                  aria-label="Select all pending tubes"
                />
              </TableHead>
            ) : null}
            <TableHead>LAB No</TableHead>
            <TableHead>Seq.</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Sample</TableHead>
            <TableHead>Tube</TableHead>
            <TableHead>Status</TableHead>
            {canPrint ? (
              <TableHead>
                <span className="sr-only">Label</span>
              </TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {samples.map((sample) => {
            const isPending = sample.status === LabSampleStatus.Pending

            return (
              <TableRow
                key={sample.id}
                className={cn(
                  sample.is_urgent && "bg-destructive/5 hover:bg-destructive/10"
                )}
              >
                {canCollect ? (
                  <TableCell>
                    <Checkbox
                      checked={isPending && ticked.has(sample.id)}
                      disabled={!isPending}
                      onCheckedChange={(checked) =>
                        onTickedChange(sample.id, checked === true)
                      }
                      aria-label={`Collect LAB No ${sample.lab_no}`}
                    />
                  </TableCell>
                ) : null}
                <TableCell>
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium tabular-nums">
                      {sample.lab_no}
                    </span>
                    {sample.is_urgent ? (
                      <Badge variant="destructive">Urgent</Badge>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell className="tabular-nums">
                  {sample.sequence}
                </TableCell>
                <TableCell
                  className="max-w-36 truncate"
                  title={sample.department.name}
                >
                  {sample.department.name}
                </TableCell>
                <TableCell>{sample.sample_type?.name ?? "—"}</TableCell>
                <TableCell
                  className={cn(
                    "max-w-32 truncate",
                    sample.tube === null && "text-muted-foreground italic"
                  )}
                  title={tubeLabel(sample)}
                >
                  {tubeLabel(sample)}
                </TableCell>
                <TableCell>
                  <div
                    className="flex items-center gap-1.5"
                    title={collectedText(sample)}
                  >
                    <LabSampleStatusBadge status={sample.status} />
                    <span className="hidden max-w-60 truncate text-xs text-muted-foreground min-[1800px]:inline">
                      {collectedText(sample)}
                    </span>
                  </div>
                </TableCell>
                {canPrint ? (
                  <TableCell>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      disabled={printDisabled}
                      onClick={() => onPrint(sample)}
                      aria-label={`Print label ${sample.lab_no}`}
                      title="Print label"
                    >
                      <PrinterIcon />
                    </Button>
                  </TableCell>
                ) : null}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </CollectionTableCard>
  )
}
