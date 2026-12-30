import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DateTime } from "@/components/date-time"
import { cn } from "@/lib/utils"
import {
  CollectionTableCard,
  collectionTableHeader,
} from "@/modules/lab/samples/components/collection-table-card"
import { LabSampleStatusBadge } from "@/modules/lab/samples/components/lab-sample-status-badge"
import { examsSummary, tubeLabel } from "@/modules/lab/samples/format"
import type { CollectionSample } from "@/modules/lab/samples/types"

type Selection = {
  ticked: ReadonlySet<number>
  allTicked: boolean | "indeterminate"
  onTickedChange: (sampleId: number, checked: boolean) => void
  onAllTickedChange: (checked: boolean) => void
}

/**
 * Tubes of a bill, one row per Lab No (first draw first): the uncollected ones on the Collection
 * tab, the collected ones, with when, on the Collected tab.
 */
export function LabItemsTable({
  samples,
  emptyText,
  selection,
  rowAction,
  actions,
}: {
  samples: CollectionSample[]
  emptyText: string
  /** Adds a checkbox per row and one for all. */
  selection?: Selection
  /** Adds a last column with a button per row; `header` is for screen readers. */
  rowAction?: {
    header: string
    render: (sample: CollectionSample) => React.ReactNode
  }
  actions?: React.ReactNode
}) {
  return (
    <CollectionTableCard
      title={`Lab Items (${samples.length})`}
      actions={actions}
    >
      <Table>
        <TableHeader className={collectionTableHeader}>
          <TableRow>
            {selection ? (
              <TableHead>
                <Checkbox
                  checked={selection.allTicked}
                  onCheckedChange={(checked) =>
                    selection.onAllTickedChange(checked === true)
                  }
                  aria-label="Select all tubes"
                />
              </TableHead>
            ) : null}
            <TableHead>Lab No</TableHead>
            <TableHead>Exam Name</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Sample</TableHead>
            <TableHead>Container</TableHead>
            <TableHead>Status</TableHead>
            {rowAction ? (
              <TableHead>
                <span className="sr-only">{rowAction.header}</span>
              </TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {samples.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={6 + (selection ? 1 : 0) + (rowAction ? 1 : 0)}
                className="whitespace-normal text-muted-foreground"
              >
                {emptyText}
              </TableCell>
            </TableRow>
          ) : null}
          {samples.map((sample) => (
            <TableRow
              key={sample.id}
              className={cn(
                sample.is_urgent && "bg-destructive/5 hover:bg-destructive/10"
              )}
            >
              {selection ? (
                <TableCell>
                  <Checkbox
                    checked={selection.ticked.has(sample.id)}
                    onCheckedChange={(checked) =>
                      selection.onTickedChange(sample.id, checked === true)
                    }
                    aria-label={`Select Lab No ${sample.lab_no}`}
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
                <LabSampleStatusBadge status={sample.status} />
                {sample.collected_at ? (
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    <DateTime value={sample.collected_at} />
                  </div>
                ) : null}
              </TableCell>
              {rowAction ? (
                <TableCell>{rowAction.render(sample)}</TableCell>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </CollectionTableCard>
  )
}
