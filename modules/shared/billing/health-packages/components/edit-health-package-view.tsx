"use client"

import { PageHeader } from "@/components/page-header"
import { QueryError } from "@/components/query-error"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { ErrorCode, hasErrorCode } from "@/lib/api-error"
import {
  EditHealthPackageForm,
  HealthPackageFormSkeleton,
} from "@/modules/shared/billing/health-packages/components/health-package-form"
import { useHealthPackage } from "@/modules/shared/billing/health-packages/queries"
import { useBreadcrumbLabel } from "@/modules/shared/layout/breadcrumbs"

/** Loads the package, then its edit form ("Edit package"). */
export function EditHealthPackageView({
  healthPackageId,
}: {
  healthPackageId: number
}) {
  const query = useHealthPackage(healthPackageId)
  useBreadcrumbLabel(String(healthPackageId), query.data?.name)

  if (query.isPending) {
    return <HealthPackageFormSkeleton />
  }
  if (query.isError) {
    if (hasErrorCode(query.error, ErrorCode.NotFound)) {
      return (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>Package not found</EmptyTitle>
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
      <PageHeader title="Edit package" description={record.name} />
      <EditHealthPackageForm key={record.id} record={record} />
    </div>
  )
}
