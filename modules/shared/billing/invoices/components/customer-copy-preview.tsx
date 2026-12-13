"use client"

import { FileTextIcon } from "lucide-react"
import { useEffect, useMemo } from "react"

import { QueryError } from "@/components/query-error"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { useCustomerCopyPreview } from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"

/**
 * The bill's latest Customer Copy as the backend renders it (the A5 PDF that prints, marked
 * "Preview"), refetched whenever the bill's status, payments or changes change. Empty until a bill is loaded.
 */
export function CustomerCopyPreview({ invoice }: { invoice: Invoice | null }) {
  const version = invoice
    ? `${invoice.status}:${invoice.paid_amount}:${invoice.payments?.length ?? 0}:${invoice.changes?.length ?? 0}`
    : ""
  const query = useCustomerCopyPreview(invoice?.id ?? null, version)
  const url = useObjectUrl(query.data)

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Customer Copy</CardTitle>
      </CardHeader>
      <CardContent>
        {invoice === null ? (
          <Empty className="aspect-148/210">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileTextIcon />
              </EmptyMedia>
              <EmptyTitle>No invoice loaded</EmptyTitle>
              <EmptyDescription>
                The invoice&apos;s Customer Copy shows here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : query.isError ? (
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        ) : url === null ? (
          <Skeleton className="aspect-148/210 w-full" />
        ) : (
          <iframe
            title={`Customer Copy of ${invoice.invoice_no}`}
            src={`${url}#toolbar=0&navpanes=0&view=FitH`}
            className="aspect-148/210 w-full rounded-md border bg-background"
          />
        )}
      </CardContent>
    </Card>
  )
}

/** An object URL for the PDF while it is shown, revoked when it changes or unmounts. */
function useObjectUrl(blob: Blob | undefined): string | null {
  const url = useMemo(
    () =>
      blob === undefined
        ? null
        : URL.createObjectURL(new Blob([blob], { type: "application/pdf" })),
    [blob]
  )

  useEffect(
    () => () => {
      if (url !== null) {
        URL.revokeObjectURL(url)
      }
    },
    [url]
  )

  return url
}
