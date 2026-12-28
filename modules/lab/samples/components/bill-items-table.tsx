import { Checkbox } from "@/components/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDeliveryTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { LabSampleStatus } from "@/modules/lab/enums"
import type {
  BillItem,
  BillItemCollection,
} from "@/modules/lab/samples/bill-items"
import {
  CollectionTableCard,
  collectionTableHeader,
} from "@/modules/lab/samples/components/collection-table-card"
import { shortExamName } from "@/modules/lab/samples/format"
import type { LabExam } from "@/modules/lab/samples/types"

/** Takes the width the other columns leave; its up to 40 characters wrap when that is too little. */
const examNameCell = "w-full min-w-20 whitespace-normal"

/**
 * Every exam on the bill with the Lab No it is collected under. A panel, or an exam that takes
 * several tubes, is one item with a line per collection. With the split permission, exams of any
 * uncollected tubes that hold more than one can be ticked for Split.
 */
export function BillItemsTable({
  items,
  billDeliveryAt,
  canSplit,
  splitTicked,
  onSplitTickedChange,
  actions,
}: {
  items: BillItem[]
  /** For exams without a delivery time of their own. */
  billDeliveryAt: string | null
  canSplit: boolean
  splitTicked: ReadonlySet<number>
  onSplitTickedChange: (testId: number, checked: boolean) => void
  actions?: React.ReactNode
}) {
  function collectionRow(
    collection: BillItemCollection,
    exam: LabExam,
    isPart = false
  ) {
    const { test, sample } = collection
    const deliveryAt = test.delivery_at ?? billDeliveryAt

    return (
      <TableRow key={test.id}>
        {canSplit ? (
          <TableCell>
            <Checkbox
              checked={splitTicked.has(test.id)}
              disabled={
                sample.status !== LabSampleStatus.NotCollected ||
                sample.tests.length < 2
              }
              onCheckedChange={(checked) =>
                onSplitTickedChange(test.id, checked === true)
              }
              aria-label={`Split ${test.part.name} onto a new tube`}
            />
          </TableCell>
        ) : null}
        <TableCell className="tabular-nums">{sample.lab_no}</TableCell>
        <TableCell>{exam.code}</TableCell>
        <TableCell
          className={cn(examNameCell, isPart ? "pl-5" : "font-medium")}
          title={exam.name}
        >
          {shortExamName(exam.name)}
        </TableCell>
        <TableCell className="whitespace-normal">
          {sample.department.name}
        </TableCell>
        <TableCell className="text-xs whitespace-normal tabular-nums">
          {deliveryAt ? formatDeliveryTime(deliveryAt) : "—"}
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
            {canSplit ? (
              <TableHead>
                <span className="sr-only">Split</span>
              </TableHead>
            ) : null}
            <TableHead>Lab No</TableHead>
            <TableHead>Code</TableHead>
            <TableHead>Exam Name</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Delivery Time</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const [first, ...others] = item.collections
            if (first && others.length === 0 && !first.test.is_chunk) {
              return collectionRow(first, item.exam)
            }

            return [
              <TableRow key={`item-${item.id}`}>
                {canSplit ? <TableCell /> : null}
                <TableCell />
                <TableCell>{item.exam.code}</TableCell>
                <TableCell
                  className={cn(examNameCell, "font-medium")}
                  title={item.exam.name}
                >
                  {shortExamName(item.exam.name)}
                </TableCell>
                <TableCell colSpan={2} />
              </TableRow>,
              ...item.collections.map((collection) =>
                collectionRow(collection, collection.test.part, true)
              ),
            ]
          })}
        </TableBody>
      </Table>
    </CollectionTableCard>
  )
}
