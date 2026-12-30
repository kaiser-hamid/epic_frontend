"use client"

import { PrinterIcon } from "lucide-react"
import { parseAsString, useQueryState } from "nuqs"
import { useRef, useState } from "react"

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
import { LabSampleStatus } from "@/modules/lab/enums"
import { LabPermission } from "@/modules/lab/permissions"
import { BillHeader } from "@/modules/lab/samples/components/bill-header"
import { CollectedInvoiceList } from "@/modules/lab/samples/components/collected-invoice-list"
import { LabItemsTable } from "@/modules/lab/samples/components/lab-items-table"
import { useLabLabelPrinter } from "@/modules/lab/samples/components/lab-label-printer"
import { useLabSampleCollection } from "@/modules/lab/samples/queries"
import type { LabSampleCollection } from "@/modules/lab/samples/types"
import { useCan } from "@/modules/shared/rbac/use-can"

/**
 * Tab 3: the invoices the user collected tubes of on the left; on the right the bill of the row opened
 * (or any bill of the branch, scanned) with its collected tubes, to print extra labels. The open bill lives in
 * the URL (`?collected_bill=`), apart from the one loaded on the Collection tab. From `lg` up the
 * tab fills the screen like the Collection tab, in the same proportions.
 */
export function CollectedTab() {
  const scanRef = useRef<HTMLInputElement>(null)
  const [invoiceNo, setInvoiceNo] = useQueryState(
    "collected_bill",
    parseAsString.withOptions({ history: "replace" })
  )
  const [rowsOpened, setRowsOpened] = useState(0)
  const query = useLabSampleCollection(invoiceNo)
  const view = invoiceNo === null ? undefined : query.data

  return (
    <div className="grid gap-3 lg:h-[calc(100svh-9rem)] lg:min-h-[22rem] lg:grid-cols-[minmax(0,35fr)_minmax(0,65fr)] lg:grid-rows-[minmax(0,1fr)]">
      <CollectedInvoiceList
        openInvoiceNo={invoiceNo}
        onOpenInvoice={(opened) => {
          void setInvoiceNo(opened)
          setRowsOpened((count) => count + 1)
        }}
      />
      <div className="flex min-w-0 flex-col gap-3 lg:min-h-0">
        <BillHeader
          scanRef={scanRef}
          scanKey={rowsOpened}
          invoiceNo={invoiceNo}
          view={view}
          isLoading={invoiceNo !== null && query.isPending}
          onInvoiceChange={(found) => void setInvoiceNo(found)}
        />
        <div className="lg:min-h-0 lg:flex-1">
          {invoiceNo === null ? (
            <Card className="lg:h-full">
              <CardContent>
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <PrinterIcon />
                    </EmptyMedia>
                    <EmptyTitle>No bill open</EmptyTitle>
                    <EmptyDescription>
                      Click an invoice in the list, or scan any invoice no or
                      Lab No, to print its labels.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </CardContent>
            </Card>
          ) : query.isError && !query.data ? (
            <QueryError error={query.error} onRetry={() => query.refetch()} />
          ) : view ? (
            <CollectedItems view={view} />
          ) : (
            <Skeleton className="h-48 w-full" />
          )}
        </div>
      </div>
    </div>
  )
}

function CollectedItems({ view }: { view: LabSampleCollection }) {
  const canPrint = useCan(LabPermission.SampleLabelPrint)
  const { print, isPrinting } = useLabLabelPrinter()

  return (
    <LabItemsTable
      samples={view.samples.filter(
        (sample) => sample.status === LabSampleStatus.Collected
      )}
      emptyText="No tube of this bill is collected yet. Collect it on the Collection tab."
      rowAction={
        canPrint
          ? {
              header: "Label",
              render: (sample) => (
                <Button
                  size="icon-sm"
                  disabled={isPrinting}
                  onClick={() =>
                    print({
                      orderId: view.order.id,
                      sampleIds: [sample.id],
                      isReprint: sample.label_print_count > 0,
                    })
                  }
                  aria-label={`Print label ${sample.lab_no}`}
                  title="Print label"
                >
                  <PrinterIcon />
                </Button>
              ),
            }
          : undefined
      }
    />
  )
}
