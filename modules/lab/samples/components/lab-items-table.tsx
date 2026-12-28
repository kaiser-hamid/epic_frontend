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
import { examsSummary, tubeLabel } from "@/modules/lab/samples/format"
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
 * The bill's tubes, one row per Lab No (first draw first): tick pending ones to collect and print
 * labels. Hover a status for when the tube was collected and by whom.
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
            <TableHead>Lab No</TableHead>
            <TableHead>Exam Name</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Sample</TableHead>
            <TableHead>Container</TableHead>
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
                      aria-label={`Collect Lab No ${sample.lab_no}`}
                    />
                  </TableCell>
                ) : null}
                <TableCell>
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="font-medium tabular-nums">
                      {sample.lab_no}
                    </span>
                    {sample.is_urgent ? (
                      <Badge variant="destructive">Urgent</Badge>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell
                  className="w-[42%] min-w-24 whitespace-normal"
                  title={sample.tests.map((test) => test.part.name).join(", ")}
                >
                  {examsSummary(sample)}
                </TableCell>
                <TableCell className="min-w-28 whitespace-normal 2xl:min-w-36">
                  {sample.department.name}
                </TableCell>
                <TableCell>{sample.sample_type?.name ?? "—"}</TableCell>
                <TableCell
                  className={cn(
                    "w-1/5 min-w-24 whitespace-normal",
                    sample.tube === null && "text-muted-foreground italic"
                  )}
                >
                  {tubeLabel(sample)}
                </TableCell>
                <TableCell>
                  <div className="w-fit" title={collectedText(sample)}>
                    <LabSampleStatusBadge status={sample.status} />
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
