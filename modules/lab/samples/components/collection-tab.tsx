"use client"

import { ScanBarcodeIcon, SplitIcon, TestTubeIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { QueryError } from "@/components/query-error"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { isApiError } from "@/lib/api-error"
import { LabSampleStatus } from "@/modules/lab/enums"
import { LabPermission } from "@/modules/lab/permissions"
import { billItems, splittableTestIds } from "@/modules/lab/samples/bill-items"
import { BillHeader } from "@/modules/lab/samples/components/bill-header"
import { BillItemsTable } from "@/modules/lab/samples/components/bill-items-table"
import { useLabLabelPrinter } from "@/modules/lab/samples/components/lab-label-printer"
import { LabItemsTable } from "@/modules/lab/samples/components/lab-items-table"
import { labSampleErrorText } from "@/modules/lab/samples/error-messages"
import {
  useCollectLabSamples,
  useLabSampleCollection,
  useSplitLabSamples,
} from "@/modules/lab/samples/queries"
import type { LabSampleCollection } from "@/modules/lab/samples/types"
import { useCan } from "@/modules/shared/rbac/use-can"

/**
 * Tab 1: scan an invoice or Lab No, see the bill's exams (Bill Items) beside its uncollected tubes
 * (Lab Items, first draw first), collect them one by one or ticked together, which prints their
 * labels, and split exams off them. A collected tube leaves Lab Items; its label is reprinted from
 * the Collected tab. The loaded bill lives in the URL (`?invoice=`), so the Not Collected tab and a
 * page reload can open it too. From `lg` up the tab fills the screen (9rem is the app header, page
 * title, tabs and spacing above and below it) and each table scrolls on its own.
 */
export function CollectionTab({
  invoiceNo,
  onInvoiceChange,
}: {
  invoiceNo: string | null
  onInvoiceChange: (invoiceNo: string | null) => void
}) {
  const scanRef = useRef<HTMLInputElement>(null)
  const query = useLabSampleCollection(invoiceNo)
  const view = invoiceNo === null ? undefined : query.data

  function focusScan() {
    scanRef.current?.focus()
    scanRef.current?.select()
  }

  // `autoFocus` alone is unreliable behind the permission gate, so focus the input on mount.
  useEffect(() => {
    scanRef.current?.focus()
  }, [])

  return (
    <div className="flex flex-col gap-3 lg:h-[calc(100svh-9rem)]">
      <BillHeader
        scanRef={scanRef}
        invoiceNo={invoiceNo}
        view={view}
        isLoading={invoiceNo !== null && query.isPending}
        onInvoiceChange={onInvoiceChange}
      />

      {invoiceNo === null ? (
        <Card>
          <CardContent>
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ScanBarcodeIcon />
                </EmptyMedia>
                <EmptyTitle>No bill loaded</EmptyTitle>
                <EmptyDescription>
                  Scan or type an invoice no or Lab No, or open a bill from the
                  Not Collected tab.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ) : query.isError && !query.data ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : view ? (
        <CollectionWorkspace
          key={view.order.id}
          view={view}
          onCollected={focusScan}
        />
      ) : (
        <Skeleton className="h-48 w-full" />
      )}
    </div>
  )
}

/**
 * A Collect press that got no answer: pressing again for the same tubes replays it under its key
 * instead of collecting twice. Dropped once the server answered; other tubes get a new key.
 */
type UnansweredCollect = { sampleIds: number[]; idempotencyKey: string }

function CollectionWorkspace({
  view,
  onCollected,
}: {
  view: LabSampleCollection
  onCollected: () => void
}) {
  const invoiceNo = view.invoice.invoice_no
  const orderId = view.order.id
  const canCollect = useCan(LabPermission.SampleCollect)
  const canSplit = useCan(LabPermission.SampleSplit)
  const { printLogged } = useLabLabelPrinter()
  const collect = useCollectLabSamples(invoiceNo, orderId)
  const split = useSplitLabSamples(invoiceNo, orderId)
  const [unanswered, setUnanswered] = useState<UnansweredCollect | null>(null)
  const [ticked, setTicked] = useState<ReadonlySet<number>>(() => new Set())
  const [splitTicked, setSplitTicked] = useState<ReadonlySet<number>>(
    () => new Set()
  )

  const uncollected = view.samples.filter(
    (sample) => sample.status === LabSampleStatus.NotCollected
  )
  const tickedIds = uncollected
    .filter((sample) => ticked.has(sample.id))
    .map((sample) => sample.id)
  const splitIds = canSplit ? splittableTestIds(view.samples, splitTicked) : []

  function setTubeTicked(id: number, checked: boolean) {
    setTicked((current) => toggled(current, id, checked))
  }

  function handleCollect(sampleIds: number[]) {
    if (sampleIds.length === 0 || collect.isPending) {
      return
    }
    const press: UnansweredCollect =
      unanswered?.sampleIds.join() === sampleIds.join()
        ? unanswered
        : { sampleIds, idempotencyKey: crypto.randomUUID() }
    setUnanswered(press)
    collect.mutate(press, {
      onSuccess: (next) => {
        setUnanswered(null)
        // Tubes ticked but not collected by this press stay ticked.
        setTicked(
          (current) =>
            new Set([...current].filter((id) => !sampleIds.includes(id)))
        )
        toast.success(
          sampleIds.length === 1
            ? "1 tube collected."
            : `${sampleIds.length} tubes collected.`
        )
        // The backend logged these labels as printed and returned their printer commands.
        printLogged(next, sampleIds)
        onCollected()
      },
      onError: (error) => {
        if (isApiError(error)) {
          setUnanswered(null)
        }
        toast.error(labSampleErrorText(error))
      },
    })
  }

  function handleSplit() {
    if (splitIds.length === 0 || split.isPending) {
      return
    }
    split.mutate(splitIds, {
      onSuccess: (next) => {
        setSplitTicked(new Set())
        const labNos = next.samples
          .filter((sample) =>
            sample.tests.some((test) => splitIds.includes(test.id))
          )
          .map((sample) => sample.lab_no)
        toast.success(`Split onto Lab No ${labNos.join(", ")}.`)
      },
      onError: (error) => toast.error(labSampleErrorText(error)),
    })
  }

  if (view.samples.length === 0) {
    return (
      <Card size="sm">
        <CardContent>
          <p className="text-sm text-muted-foreground">
            This bill has no lab tubes left: its lab tests were cancelled.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      {!canCollect && !canSplit ? (
        <p className="text-sm text-muted-foreground">
          You can view these tubes but cannot collect or split them in this
          branch.
        </p>
      ) : null}
      <div className="grid gap-3 lg:min-h-64 lg:flex-1 lg:grid-cols-[minmax(0,35fr)_minmax(0,65fr)] lg:grid-rows-[minmax(0,1fr)]">
        <BillItemsTable
          items={billItems(view.samples)}
          billDeliveryAt={view.invoice.delivery_at}
          canSplit={canSplit}
          splitTicked={splitTicked}
          onSplitTickedChange={(testId, checked) =>
            setSplitTicked((current) => toggled(current, testId, checked))
          }
          actions={
            canSplit ? (
              <span title="Tick exams of tubes not collected yet, leaving at least one in each: each tube's ticked exams move together onto a new Lab No. The bill does not change.">
                <Button
                  variant="outline"
                  onClick={handleSplit}
                  disabled={splitIds.length === 0 || split.isPending}
                >
                  {split.isPending ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <SplitIcon data-icon="inline-start" />
                  )}
                  {splitIds.length > 0 ? `Split (${splitIds.length})` : "Split"}
                </Button>
              </span>
            ) : null
          }
        />
        <LabItemsTable
          samples={uncollected}
          selection={
            canCollect
              ? {
                  ticked,
                  allTicked:
                    tickedIds.length === 0
                      ? false
                      : tickedIds.length === uncollected.length ||
                        "indeterminate",
                  onTickedChange: setTubeTicked,
                  onAllTickedChange: (checked) =>
                    setTicked(
                      checked
                        ? new Set(uncollected.map((sample) => sample.id))
                        : new Set()
                    ),
                }
              : undefined
          }
          emptyText="Every tube of this bill is collected. Reprint a label from the Collected tab."
          rowAction={
            canCollect
              ? {
                  header: "Collect",
                  render: (sample) => (
                    <Button
                      size="icon-sm"
                      disabled={collect.isPending}
                      onClick={() => handleCollect([sample.id])}
                      aria-label={`Collect Lab No ${sample.lab_no}`}
                      title="Collect and print label"
                    >
                      {collect.isPending &&
                      collect.variables.sampleIds.includes(sample.id) ? (
                        <Spinner />
                      ) : (
                        <TestTubeIcon />
                      )}
                    </Button>
                  ),
                }
              : undefined
          }
          actions={
            canCollect ? (
              <Button
                onClick={() => handleCollect(tickedIds)}
                disabled={tickedIds.length === 0 || collect.isPending}
              >
                {collect.isPending ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <TestTubeIcon data-icon="inline-start" />
                )}
                {tickedIds.length > 0
                  ? `Collect (${tickedIds.length})`
                  : "Collect"}
              </Button>
            ) : null
          }
        />
      </div>
    </>
  )
}

function toggled(
  current: ReadonlySet<number>,
  id: number,
  checked: boolean
): ReadonlySet<number> {
  const next = new Set(current)
  if (checked) {
    next.add(id)
  } else {
    next.delete(id)
  }
  return next
}
