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
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { isApiError } from "@/lib/api-error"
import { cn } from "@/lib/utils"
import { LabSampleStatus } from "@/modules/lab/enums"
import { LabPermission } from "@/modules/lab/permissions"
import { useLabLabelPrinter } from "@/modules/lab/samples/components/lab-label-printer"
import { LabSampleStatusBadge } from "@/modules/lab/samples/components/lab-sample-status-badge"
import {
  LabSampleErrorCode,
  labSampleErrorText,
} from "@/modules/lab/samples/error-messages"
import {
  collectionNote,
  examsSummary,
  tubeLabel,
} from "@/modules/lab/samples/format"
import {
  useCollectLabSamples,
  useFindLabSampleCollection,
  useLabSampleCollection,
  useSplitLabSample,
} from "@/modules/lab/samples/queries"
import type {
  CollectionSample,
  LabSampleCollection,
} from "@/modules/lab/samples/types"
import { genderLabels } from "@/modules/shared/patient/enums"
import { useCan } from "@/modules/shared/rbac/use-can"

/**
 * Tab 1: scan an invoice or LAB No, see the bill and its tubes (first draw first), tick pending
 * tubes and collect them, print labels, and split exams off a pending tube. The loaded bill
 * lives in the URL (`?invoice=`), so the Pending tab and a page reload can open it too.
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
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 xl:grid-cols-[20rem_1fr]">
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
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-3 2xl:grid-cols-4">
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
            <Info label="Remarks" value={invoice?.remarks} />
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
  const split = useSplitLabSample(invoiceNo)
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
  const isSplittable =
    canSplit &&
    selected?.status === LabSampleStatus.Pending &&
    selected.tests.length > 1
  const splitIds = isSplittable
    ? selected.tests
        .filter((test) => splitTicked.has(test.id))
        .map((test) => test.id)
    : []
  const canSplitNow =
    selected !== null &&
    splitIds.length > 0 &&
    splitIds.length < selected.tests.length

  function setTubeTicked(id: number, checked: boolean) {
    setTicked((current) => toggled(current, id, checked))
  }

  function selectTube(id: number) {
    if (id !== selectedId) {
      setSelectedId(id)
      setSplitTicked(new Set())
    }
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
    if (!selected || !canSplitNow || split.isPending) {
      return
    }
    split.mutate(
      { sampleId: selected.id, testIds: splitIds },
      {
        onSuccess: (next) => {
          setSplitTicked(new Set())
          const moved = next.samples.find((sample) =>
            sample.tests.some((test) => splitIds.includes(test.id))
          )
          toast.success(
            moved
              ? `Split onto LAB No ${moved.lab_no}.`
              : "The exams were split onto a new tube."
          )
        },
        onError: (error) => toast.error(labSampleErrorText(error)),
      }
    )
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_14rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <Card size="sm" className="min-w-0">
          <CardHeader>
            <CardTitle>Tubes</CardTitle>
          </CardHeader>
          <CardContent>
            {view.samples.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                This bill has no lab tubes left: its lab tests were cancelled.
              </p>
            ) : (
              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>LAB No</TableHead>
                      <TableHead>Seq.</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Sample</TableHead>
                      <TableHead>Tube</TableHead>
                      <TableHead>Exams</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Collected at</TableHead>
                      {canCollect ? (
                        <TableHead>
                          <label className="flex items-center gap-2">
                            <Checkbox
                              checked={allState}
                              disabled={pendingIds.length === 0}
                              onCheckedChange={(checked) =>
                                setTicked(
                                  checked === true
                                    ? new Set(pendingIds)
                                    : new Set()
                                )
                              }
                              aria-label="Select all pending tubes"
                            />
                            Coll.
                          </label>
                        </TableHead>
                      ) : null}
                      {canPrint ? (
                        <TableHead>
                          <span className="sr-only">Label</span>
                        </TableHead>
                      ) : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {view.samples.map((sample) => (
                      <TubeRow
                        key={sample.id}
                        sample={sample}
                        isSelected={sample.id === selected?.id}
                        onSelect={() => selectTube(sample.id)}
                        canCollect={canCollect}
                        canPrint={canPrint}
                        ticked={ticked.has(sample.id)}
                        onTickedChange={(checked) =>
                          setTubeTicked(sample.id, checked)
                        }
                        printDisabled={isPrinting}
                        onPrint={() => printSamples([sample])}
                      />
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {selected ? (
          <Card size="sm" className="min-w-0">
            <CardHeader>
              <CardTitle>Exams in LAB No {selected.lab_no}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {isSplittable ? (
                        <TableHead className="w-16">Split</TableHead>
                      ) : null}
                      <TableHead>Exam</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Billed as</TableHead>
                      <TableHead>Collection note</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selected.tests.map((test) => (
                      <TableRow
                        key={test.id}
                        data-state={
                          splitTicked.has(test.id) ? "selected" : undefined
                        }
                      >
                        {isSplittable ? (
                          <TableCell>
                            <Checkbox
                              checked={splitTicked.has(test.id)}
                              onCheckedChange={(checked) =>
                                setSplitTicked((current) =>
                                  toggled(current, test.id, checked === true)
                                )
                              }
                              aria-label={`Split ${test.part.name} onto a new tube`}
                            />
                          </TableCell>
                        ) : null}
                        <TableCell className="font-medium">
                          {test.part.name}
                        </TableCell>
                        <TableCell>{test.part.code}</TableCell>
                        <TableCell>
                          {test.is_chunk ? test.exam.name : "—"}
                        </TableCell>
                        <TableCell className="max-w-72 whitespace-normal text-muted-foreground">
                          {collectionNote(test) ?? "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {selected.split_from_lab_no ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Split from LAB No {selected.split_from_lab_no}.
                </p>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </div>

      <Card size="sm" className="self-start">
        <CardHeader>
          <CardTitle>Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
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
          {canSplit ? (
            <Button
              variant="outline"
              onClick={handleSplit}
              disabled={!canSplitNow || split.isPending}
            >
              {split.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SplitIcon data-icon="inline-start" />
              )}
              {splitIds.length > 0 ? `Split (${splitIds.length})` : "Split"}
            </Button>
          ) : null}
          {canPrint ? (
            <Button
              variant="outline"
              onClick={() => printSamples(view.samples)}
              disabled={view.samples.length === 0 || isPrinting}
            >
              <PrinterIcon data-icon="inline-start" />
              Label (All)
            </Button>
          ) : null}
          {canSplit ? (
            <p className="text-xs text-muted-foreground">
              Split: tick exams of a pending tube to move them onto a new LAB
              No. The bill does not change.
            </p>
          ) : null}
          {!canCollect && !canPrint && !canSplit ? (
            <p className="text-sm text-muted-foreground">
              You can view these tubes but cannot collect, split or print labels
              in this branch.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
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

function TubeRow({
  sample,
  isSelected,
  onSelect,
  canCollect,
  canPrint,
  ticked,
  onTickedChange,
  printDisabled,
  onPrint,
}: {
  sample: CollectionSample
  isSelected: boolean
  onSelect: () => void
  canCollect: boolean
  canPrint: boolean
  ticked: boolean
  onTickedChange: (checked: boolean) => void
  printDisabled: boolean
  onPrint: () => void
}) {
  const isPending = sample.status === LabSampleStatus.Pending

  return (
    <TableRow
      data-state={ticked || isSelected ? "selected" : undefined}
      className={cn(
        "cursor-pointer",
        sample.is_urgent && "bg-destructive/5 hover:bg-destructive/10"
      )}
      onClick={onSelect}
    >
      <TableCell>
        <span className="flex flex-wrap items-center gap-2 font-medium tabular-nums">
          {sample.lab_no}
          {sample.is_urgent ? (
            <Badge variant="destructive">Urgent</Badge>
          ) : null}
        </span>
      </TableCell>
      <TableCell className="tabular-nums">{sample.sequence}</TableCell>
      <TableCell>{sample.department.name}</TableCell>
      <TableCell>
        {sample.sample_type
          ? `${sample.sample_type.name} (${sample.sample_type.code})`
          : "—"}
      </TableCell>
      <TableCell
        className={cn(sample.tube === null && "text-muted-foreground italic")}
      >
        {tubeLabel(sample)}
      </TableCell>
      <TableCell className="max-w-56 truncate">
        {examsSummary(sample)}
      </TableCell>
      <TableCell>
        <LabSampleStatusBadge status={sample.status} />
      </TableCell>
      <TableCell>
        {sample.collected_at ? (
          <div className="flex flex-col">
            <DateTime value={sample.collected_at} />
            {sample.collected_by ? (
              <span className="text-xs text-muted-foreground">
                {sample.collected_by.name}
              </span>
            ) : null}
          </div>
        ) : (
          "—"
        )}
      </TableCell>
      {canCollect ? (
        <TableCell onClick={(event) => event.stopPropagation()}>
          <Checkbox
            checked={isPending && ticked}
            disabled={!isPending}
            onCheckedChange={(checked) => onTickedChange(checked === true)}
            aria-label={`Collect LAB No ${sample.lab_no}`}
          />
        </TableCell>
      ) : null}
      {canPrint ? (
        <TableCell onClick={(event) => event.stopPropagation()}>
          <Button
            variant="outline"
            size="xs"
            disabled={printDisabled}
            onClick={onPrint}
            aria-label={`Print label ${sample.lab_no}`}
          >
            <PrinterIcon data-icon="inline-start" />
            Label
          </Button>
        </TableCell>
      ) : null}
    </TableRow>
  )
}
