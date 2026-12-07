"use client"

import { PageHeader } from "@/components/page-header"
import { QueryError } from "@/components/query-error"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorCode, hasErrorCode } from "@/lib/api-error"
import { useBreadcrumbLabel } from "@/modules/shared/layout/breadcrumbs"
import { EditTestItemForm } from "@/modules/shared/test-catalog/test-items/components/test-item-form"
import { useTestItem } from "@/modules/shared/test-catalog/test-items/queries"

/** Loads the test item, then its edit form ("Edit exam"). */
export function EditTestItemView({ testItemId }: { testItemId: number }) {
  const query = useTestItem(testItemId)
  useBreadcrumbLabel(String(testItemId), query.data?.code)

  if (query.isPending) {
    return <Skeleton className="h-96 w-full max-w-5xl" />
  }
  if (query.isError) {
    if (hasErrorCode(query.error, ErrorCode.NotFound)) {
      return (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>Exam not found</EmptyTitle>
            <EmptyDescription>
              It may have been removed, or the link is wrong.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )
    }
    return <QueryError error={query.error} onRetry={() => query.refetch()} />
  }

  const record = query.data

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Edit exam"
        description={`${record.code} · ${record.name}`}
      />
      <EditTestItemForm key={record.id} record={record} />
    </div>
  )
}
