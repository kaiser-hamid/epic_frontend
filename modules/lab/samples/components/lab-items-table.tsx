import { PrinterIcon } from "lucide-react"

import { DateTime } from "@/components/date-time"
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
import { cn } from "@/lib/utils"
import { LabSampleStatus } from "@/modules/lab/enums"
import {
  CollectionTableCard,
  collectionTableHeader,
} from "@/modules/lab/samples/components/collection-table-card"
import { LabSampleStatusBadge } from "@/modules/lab/samples/components/lab-sample-status-badge"
import { tubeLabel } from "@/modules/lab/samples/format"
import type { CollectionSample } from "@/modules/lab/samples/types"

/**
 * The bill's tubes, one row per LAB No (first draw first): tick pending ones to collect, print a
 * label, and click a row to mark its exams in Bill Items.
 */
export function LabItemsTable({
  samples,
  selectedSampleId,
  onSelectSample,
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
  selectedSampleId: number | null
  onSelectSample: (sampleId: number) => void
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
            <TableHead>Sample / tube</TableHead>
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
                data-state={
                  sample.id === selectedSampleId ? "selected" : undefined
                }
                className={cn(
                  "cursor-pointer",
                  sample.is_urgent && "bg-destructive/5 hover:bg-destructive/10"
                )}
                onClick={() => onSelectSample(sample.id)}
              >
                {canCollect ? (
                  <TableCell onClick={(event) => event.stopPropagation()}>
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
                  <div className="flex flex-col items-start gap-0.5">
                    <span className="font-medium tabular-nums">
                      {sample.lab_no}
                    </span>
                    {sample.is_urgent ? (
                      <Badge variant="destructive">Urgent</Badge>
                    ) : null}
                    {sample.split_from_lab_no ? (
                      <span className="text-xs text-muted-foreground">
                        Split from {sample.split_from_lab_no}
                      </span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell className="tabular-nums">
                  {sample.sequence}
                </TableCell>
                <TableCell className="whitespace-normal">
                  {sample.department.name}
                </TableCell>
                <TableCell className="whitespace-normal">
                  <div className="flex flex-col">
                    <span>
                      {sample.sample_type
                        ? `${sample.sample_type.name} (${sample.sample_type.code})`
                        : "—"}
                    </span>
                    <span
                      className={cn(
                        "text-xs text-muted-foreground",
                        sample.tube === null && "italic"
                      )}
                    >
                      {tubeLabel(sample)}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col items-start gap-0.5">
                    <LabSampleStatusBadge status={sample.status} />
                    {sample.collected_at ? (
                      <span className="text-xs whitespace-normal text-muted-foreground">
                        <DateTime value={sample.collected_at} />
                      </span>
                    ) : null}
                    {sample.collected_by ? (
                      <span className="text-xs whitespace-normal text-muted-foreground">
                        {sample.collected_by.name}
                      </span>
                    ) : null}
                  </div>
                </TableCell>
                {canPrint ? (
                  <TableCell onClick={(event) => event.stopPropagation()}>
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
