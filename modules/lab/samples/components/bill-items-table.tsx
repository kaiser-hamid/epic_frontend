import { Checkbox } from "@/components/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { LabSampleStatus } from "@/modules/lab/enums"
import type {
  BillItem,
  BillItemCollection,
} from "@/modules/lab/samples/bill-items"
import {
  CollectionTableCard,
  collectionTableHeader,
} from "@/modules/lab/samples/components/collection-table-card"
import { collectionNote } from "@/modules/lab/samples/format"

/**
 * Every exam on the bill with the LAB No it is collected under. A panel, or an exam that takes
 * several tubes, is one item with a line per collection. The selected tube's exams are marked;
 * clicking an exam selects its tube. With the split permission, exams of any pending tubes that hold
 * more than one can be ticked for Split.
 */
export function BillItemsTable({
  items,
  selectedSampleId,
  onSelectSample,
  canSplit,
  splitTicked,
  onSplitTickedChange,
  actions,
}: {
  items: BillItem[]
  selectedSampleId: number | null
  onSelectSample: (sampleId: number) => void
  canSplit: boolean
  splitTicked: ReadonlySet<number>
  onSplitTickedChange: (testId: number, checked: boolean) => void
  actions?: React.ReactNode
}) {
  function collectionRow(
    collection: BillItemCollection,
    name: React.ReactNode,
    code: string
  ) {
    const { test, sample } = collection

    return (
      <TableRow
        key={test.id}
        data-state={sample.id === selectedSampleId ? "selected" : undefined}
        className="cursor-pointer"
        onClick={() => onSelectSample(sample.id)}
      >
        {canSplit ? (
          <TableCell onClick={(event) => event.stopPropagation()}>
            <Checkbox
              checked={splitTicked.has(test.id)}
              disabled={
                sample.status !== LabSampleStatus.Pending ||
                sample.tests.length < 2
              }
              onCheckedChange={(checked) =>
                onSplitTickedChange(test.id, checked === true)
              }
              aria-label={`Split ${test.part.name} onto a new tube`}
            />
          </TableCell>
        ) : null}
        <TableCell className="min-w-32 font-medium whitespace-normal">
          {name}
        </TableCell>
        <TableCell>{code}</TableCell>
        <TableCell className="tabular-nums">{sample.lab_no}</TableCell>
        <TableCell className="min-w-28 whitespace-normal text-muted-foreground">
          {collectionNote(test) ?? "—"}
        </TableCell>
      </TableRow>
    )
  }

  return (
    <CollectionTableCard
      title={`Bill Items (${items.length})`}
      actions={actions}
    >
      <Table>
        <TableHeader className={collectionTableHeader}>
          <TableRow>
            {canSplit ? <TableHead className="w-12">Split</TableHead> : null}
            <TableHead>Exam</TableHead>
            <TableHead>Code</TableHead>
            <TableHead>LAB No</TableHead>
            <TableHead>Collection note</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const [first, ...others] = item.collections
            if (first && others.length === 0 && !first.test.is_chunk) {
              return collectionRow(first, item.exam.name, item.exam.code)
            }

            return [
              <TableRow key={`item-${item.id}`}>
                {canSplit ? <TableCell /> : null}
                <TableCell className="font-medium whitespace-normal">
                  {item.exam.name}
                </TableCell>
                <TableCell>{item.exam.code}</TableCell>
                <TableCell colSpan={2} />
              </TableRow>,
              ...item.collections.map((collection) =>
                collectionRow(
                  collection,
                  <span className="block pl-4 font-normal">
                    {collection.test.part.name}
                  </span>,
                  collection.test.part.code
                )
              ),
            ]
          })}
        </TableBody>
      </Table>
    </CollectionTableCard>
  )
}
