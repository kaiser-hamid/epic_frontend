"use client"

import { PageHeaderSkeleton } from "@/components/detail-skeleton"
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
import { CheckupGroupList } from "@/modules/shared/billing/corporate-checkups/components/checkup-group-list"
import { CorporateEmployeeList } from "@/modules/shared/billing/corporate-checkups/components/corporate-employee-list"
import { useCheckupCompany } from "@/modules/shared/billing/corporate-checkups/queries"
import type { CheckupCompany } from "@/modules/shared/billing/corporate-checkups/types"
import { useBreadcrumbLabel } from "@/modules/shared/layout/breadcrumbs"

/**
 * Loads the company for one of its pages (employees, exam groups): its name replaces the id
 * in the breadcrumb; while it loads a skeleton shows, and a company not engaged for the checkup
 * (or gone) gives "Company not found".
 */
function CheckupCompanyLoader({
  companyId,
  children,
}: {
  companyId: number
  children: (company: CheckupCompany) => React.ReactNode
}) {
  const query = useCheckupCompany(companyId)
  useBreadcrumbLabel(String(companyId), query.data?.name)

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeaderSkeleton />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (query.isError) {
    if (hasErrorCode(query.error, ErrorCode.NotFound)) {
      return (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>Company not found</EmptyTitle>
            <EmptyDescription>
              It may not be engaged for the pre-health checkup, or the link is
              wrong.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )
    }
    return <QueryError error={query.error} onRetry={() => query.refetch()} />
  }

  return <div className="flex flex-col gap-6">{children(query.data)}</div>
}

/** A company's Employees page. */
export function CheckupCompanyEmployeesView({
  companyId,
}: {
  companyId: number
}) {
  return (
    <CheckupCompanyLoader companyId={companyId}>
      {(company) => (
        <>
          <PageHeader
            title="Employees"
            description={`${company.name}: each is assigned one exam group and billed for it once, on Corp. Pre-health Entry.`}
          />
          <CorporateEmployeeList company={company} />
        </>
      )}
    </CheckupCompanyLoader>
  )
}

/** A company's Exam Groups page. */
export function CheckupCompanyGroupsView({ companyId }: { companyId: number }) {
  return (
    <CheckupCompanyLoader companyId={companyId}>
      {(company) => (
        <>
          <PageHeader
            title="Exam Groups"
            description={`${company.name}: the exams each group of employees gets, at the fixed price the company is billed per employee.`}
          />
          <CheckupGroupList company={company} />
        </>
      )}
    </CheckupCompanyLoader>
  )
}
