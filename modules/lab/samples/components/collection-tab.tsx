"use client"

import {
  PrinterIcon,
  ScanBarcodeIcon,
  SplitIcon,
  TestTubeIcon,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { DateTime } from "@/components/date-time"
import { QueryError } from "@/components/query-error"
import { ScanLookupBox } from "@/components/scan-lookup-box"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import { BillItemsTable } from "@/modules/lab/samples/components/bill-items-table"
import { useLabLabelPrinter } from "@/modules/lab/samples/components/lab-label-printer"
import { LabItemsTable } from "@/modules/lab/samples/components/lab-items-table"
import {
  LabSampleErrorCode,
  labSampleErrorText,
} from "@/modules/lab/samples/error-messages"
import {
  useCollectLabSamples,
  useFindLabSampleCollection,
  useLabSampleCollection,
  useSplitLabSamples,
} from "@/modules/lab/samples/queries"
import type {
  CollectionSample,
  LabSampleCollection,
} from "@/modules/lab/samples/types"
import { genderLabels } from "@/modules/shared/patient/enums"
import { useCan } from "@/modules/shared/rbac/use-can"

/**
 * Tab 1: scan an invoice or LAB No, see the bill's exams (Bill Items) beside its tubes (Lab Items,
 * first draw first), tick pending tubes and collect them, print labels, and split exams off
 * pending tubes. The loaded bill lives in the URL (`?invoice=`), so the Pending tab and a page
 * reload can open it too. From `lg` up the tab fills the screen (9rem is the app header, page title,
 * tabs and spacing above and below it) and each table scrolls on its own.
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
  const lookup = useFindLabSampleCollection()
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
      <div className="grid gap-3 lg:grid-cols-[16rem_1fr]">
        <ScanLookupBox
          scanRef={scanRef}
          title="Work list"
          label="Invoice no or LAB No"
          lookup={lookup}
          errorText={labSampleErrorText}
          notFoundCodes={[LabSampleErrorCode.LabOrderNotFound]}
          onFound={(found) => onInvoiceChange(found.invoice.invoice_no)}
          onNotFound={() => onInvoiceChange(null)}
          initialValue={invoiceNo ?? ""}
        />
        <BillInformation
          view={view}
          isLoading={invoiceNo !== null && query.isPending}
        />
      </div>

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
                  Scan or type an invoice no or LAB No, or open a bill from the
                  Pending tab.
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

function BillInformation({
  view,
  isLoading,
}: {
  view: LabSampleCollection | undefined
  isLoading: boolean
}) {
  const patient = view?.patient
  const invoice = view?.invoice

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Patient information</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-3 xl:grid-cols-4">
            <Info label="Invoice no" value={invoice?.invoice_no} />
            <Info
              label="Invoice date"
              value={
                invoice ? <DateTime value={invoice.billed_at} /> : undefined
              }
            />
            <Info
              label="Delivery"
              value={
                invoice?.delivery_at ? (
                  <DateTime value={invoice.delivery_at} />
                ) : undefined
              }
            />
            <Info label="Patient no" value={patient?.patient_no} />
            <Info label="Patient name" value={patient?.name} />
            <Info
              label="Age / gender"
              value={
                patient
                  ? [
                      patient.age_label,
                      patient.gender ? genderLabels[patient.gender] : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || undefined
                  : undefined
              }
            />
            <Info label="Phone mobile" value={patient?.phone} />
            <Info
              label="Ref. doc. name"
              value={invoice ? (invoice.referred_by ?? "Self") : undefined}
            />
          </dl>
        )}
      </CardContent>
    </Card>
  )
}

function Info({
  label,
  value,
}: {
  label: string
  value: React.ReactNode | null | undefined
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-medium">{value ?? "—"}</dd>
    </div>
  )
}

/**
 * A key per Collect press: kept when the request got no answer, so pressing again replays it
 * instead of collecting twice; replaced once the server answered.
 */
function newKey() {
  return crypto.randomUUID()
}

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
  const canPrint = useCan(LabPermission.SampleLabelPrint)
  const { print, printLogged, isPrinting } = useLabLabelPrinter()
  const collect = useCollectLabSamples(invoiceNo, orderId)
  const split = useSplitLabSamples(invoiceNo, orderId)
  const [collectKey, setCollectKey] = useState(newKey)
  const [ticked, setTicked] = useState<ReadonlySet<number>>(() => new Set())
  const [selectedId, setSelectedId] = useState<number | null>(
    () => view.samples[0]?.id ?? null
  )
  const [splitTicked, setSplitTicked] = useState<ReadonlySet<number>>(
    () => new Set()
  )

  // Ticks on tubes that stopped being pending (after a refresh) no longer count.
  const pendingIds = view.samples
    .filter((sample) => sample.status === LabSampleStatus.Pending)
    .map((sample) => sample.id)
  const chosenIds = pendingIds.filter((id) => ticked.has(id))
  const allState =
    pendingIds.length > 0 && chosenIds.length === pendingIds.length
      ? true
      : chosenIds.length > 0
        ? "indeterminate"
        : false
  const selected =
    view.samples.find((sample) => sample.id === selectedId) ??
    view.samples[0] ??
    null
  const splitIds = canSplit ? splittableTestIds(view.samples, splitTicked) : []

  function setTubeTicked(id: number, checked: boolean) {
    setTicked((current) => toggled(current, id, checked))
  }

  function printSamples(samples: CollectionSample[]) {
    print({
      orderId,
      sampleIds: samples.map((sample) => sample.id),
      isReprint: samples.some((sample) => sample.label_print_count > 0),
    })
  }

  function handleCollect() {
    if (chosenIds.length === 0 || collect.isPending) {
      return
    }
    collect.mutate(
      { sampleIds: chosenIds, idempotencyKey: collectKey },
      {
        onSuccess: (next) => {
          setCollectKey(newKey())
          setTicked(new Set())
          toast.success(
            chosenIds.length === 1
              ? "1 tube collected."
              : `${chosenIds.length} tubes collected.`
          )
          // The backend logged these labels as printed and returned their printer commands.
          printLogged(next, chosenIds)
          onCollected()
        },
        onError: (error) => {
          if (isApiError(error)) {
            setCollectKey(newKey())
          }
          toast.error(labSampleErrorText(error))
        },
      }
    )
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
        toast.success(`Split onto LAB No ${labNos.join(", ")}.`)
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
      {!canCollect && !canPrint && !canSplit ? (
        <p className="text-sm text-muted-foreground">
          You can view these tubes but cannot collect, split or print labels in
          this branch.
        </p>
      ) : null}
      <div className="grid gap-3 lg:min-h-64 lg:flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:grid-rows-[minmax(0,1fr)]">
        <BillItemsTable
          items={billItems(view.samples)}
          selectedSampleId={selected?.id ?? null}
          onSelectSample={setSelectedId}
          canSplit={canSplit}
          splitTicked={splitTicked}
          onSplitTickedChange={(testId, checked) =>
            setSplitTicked((current) => toggled(current, testId, checked))
          }
          actions={
            canSplit ? (
              <span title="Tick exams of pending tubes, leaving at least one in each: each tube's ticked exams move together onto a new LAB No. The bill does not change.">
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
          samples={view.samples}
          selectedSampleId={selected?.id ?? null}
          onSelectSample={setSelectedId}
          canCollect={canCollect}
          ticked={ticked}
          allTicked={allState}
          onTickedChange={setTubeTicked}
          onAllTickedChange={(checked) =>
            setTicked(checked ? new Set(pendingIds) : new Set())
          }
          canPrint={canPrint}
          printDisabled={isPrinting}
          onPrint={(sample) => printSamples([sample])}
          actions={
            canPrint || canCollect ? (
              <>
                {canPrint ? (
                  <Button
                    variant="outline"
                    onClick={() => printSamples(view.samples)}
                    disabled={isPrinting}
                  >
                    <PrinterIcon data-icon="inline-start" />
                    Label (All)
                  </Button>
                ) : null}
                {canCollect ? (
                  <Button
                    onClick={handleCollect}
                    disabled={chosenIds.length === 0 || collect.isPending}
                  >
                    {collect.isPending ? (
                      <Spinner data-icon="inline-start" />
                    ) : (
                      <TestTubeIcon data-icon="inline-start" />
                    )}
                    {chosenIds.length > 0
                      ? `Collect (${chosenIds.length})`
                      : "Collect"}
                  </Button>
                ) : null}
              </>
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
