import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { parseRouteId } from "@/lib/route-params"
import { CheckupCompanyGroupsView } from "@/modules/shared/billing/corporate-checkups/components/checkup-company-pages"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Exam Groups" }

export default async function CorporateCheckupGroupsPage({
  params,
}: PageProps<"/marketing/corporate-checkups/[companyId]/groups">) {
  const companyId = parseRouteId((await params).companyId)
  if (companyId === null) {
    notFound()
  }

  return (
    <RequirePermission permission={SharedPermission.CorporateCheckupView}>
      <CheckupCompanyGroupsView companyId={companyId} />
    </RequirePermission>
  )
}
