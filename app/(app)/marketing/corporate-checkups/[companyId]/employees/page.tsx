import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { parseRouteId } from "@/lib/route-params"
import { CheckupCompanyEmployeesView } from "@/modules/shared/billing/corporate-checkups/components/checkup-company-pages"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Corporate Employees" }

export default async function CorporateCheckupEmployeesPage({
  params,
}: PageProps<"/marketing/corporate-checkups/[companyId]/employees">) {
  const companyId = parseRouteId((await params).companyId)
  if (companyId === null) {
    notFound()
  }

  return (
    <RequirePermission permission={SharedPermission.CorporateCheckupView}>
      <CheckupCompanyEmployeesView companyId={companyId} />
    </RequirePermission>
  )
}
